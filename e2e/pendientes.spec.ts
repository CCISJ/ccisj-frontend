import { expect, test } from '@playwright/test';

import {
  ADMIN,
  EMPRESA,
  abrirArchivo,
  altaDeSocio,
  cerrarSesion,
  iniciarSesion,
  pdf,
  unico,
} from './apoyo';

/**
 * Los requisitos del Anexo 2 que se completaron el 30/11, de punta a punta
 * contra la API real: certificados (RF-17), historial de estados (RF-39),
 * postulaciones de la administración (RF-37), caja por socio (RF-63) y
 * reactivar un socio (RF-12).
 */
const OFERTA = 'Vendedor de mostrador';

test('certificado aparte del CV, historial de estados y postulaciones de la administración', async ({
  page,
}) => {
  const id = unico();
  const persona = {
    nombre: 'Martina',
    apellido: `E2E ${id}`,
    email: `martina-${id}@e2e.test`,
    password: 'Lechuza-Rio-Sauce-58',
  };

  await page.goto('/registro');
  await page.getByLabel('Nombre').fill(persona.nombre);
  await page.getByLabel('Apellido').fill(persona.apellido);
  await page.getByLabel('Correo electrónico').fill(persona.email);
  await page.getByLabel('Teléfono').fill('099 333 333');
  await page.getByLabel('Contraseña', { exact: true }).fill(persona.password);
  await page.getByLabel('Repetir contraseña').fill(persona.password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).not.toHaveURL(/\/registro/);

  // RF-17: un CV y un certificado, cada uno en su lista.
  await page.goto('/mi-cv');
  await page
    .getByLabel('Subir CV en PDF')
    .setInputFiles(pdf(`cv-${id}.pdf`, `CV ${id}`));
  await expect(page.getByText(`cv-${id}.pdf`)).toBeVisible();
  await page
    .getByLabel('Subir certificado en PDF')
    .setInputFiles(pdf(`curso-${id}.pdf`, `Curso ${id}`));

  const certificados = page.getByRole('region', { name: 'Certificados' });
  await expect(certificados).toContainText(`curso-${id}.pdf`);
  await expect(
    page.getByRole('region', { name: 'Mis CV en PDF' }),
  ).not.toContainText(`curso-${id}.pdf`);

  // Al postularse, el certificado no se ofrece.
  await page.goto('/ofertas');
  await page
    .getByRole('link', { name: new RegExp(OFERTA) })
    .first()
    .click();
  await expect(page.getByLabel(`curso-${id}.pdf`)).toHaveCount(0);
  await page.getByLabel(`cv-${id}.pdf`).check();
  await page.getByRole('button', { name: 'Postularme' }).click();
  await expect(page.getByText('Ya te postulaste a esta oferta.')).toBeVisible();
  await cerrarSesion(page, persona.nombre);

  // RF-39: la empresa la pone en revisión y ve el historial.
  await iniciarSesion(page, EMPRESA);
  await page.goto('/postulaciones-recibidas');
  await page.getByText(`${persona.nombre} ${persona.apellido}`).first().click();

  const panel = page.getByRole('dialog', {
    name: `Postulación de ${persona.nombre} ${persona.apellido}`,
  });
  await panel.getByRole('button', { name: 'En revisión' }).click();
  await page.getByRole('button', { name: 'Marcar en revisión' }).click();
  await expect(page.getByText('Estado actualizado: En revisión')).toBeVisible();

  const historialEmpresa = panel.locator('[data-test="historial"] li');
  await expect(historialEmpresa).toHaveCount(2);
  await expect(historialEmpresa.nth(0)).toContainText('Nueva');
  await expect(historialEmpresa.nth(1)).toContainText('En revisión');

  // RF-17: la empresa también recibe el certificado (no solo el CV elegido)
  // y lo puede abrir.
  const certificadosEmpresa = panel.locator('[data-test="certificados"]');
  await expect(certificadosEmpresa).toContainText(`curso-${id}.pdf`);

  const certificado = await abrirArchivo(
    page,
    certificadosEmpresa.getByRole('button', { name: `Ver curso-${id}.pdf` }),
  );
  expect(certificado.status()).toBe(200);
  expect((await certificado.body()).toString()).toContain(`Curso ${id}`);
  await cerrarSesion(page, EMPRESA.nombre);

  // RF-37: la administración la encuentra, con su historial.
  await iniciarSesion(page, ADMIN);
  await page.goto('/postulaciones');
  await page.getByLabel('Buscar postulaciones').fill(persona.apellido);

  const fila = page.locator('[data-test="postulacion"]');
  await expect(fila).toHaveCount(1);
  await expect(fila).toContainText(OFERTA);
  await expect(fila).toContainText('En revisión');
  await fila.getByText('Ver historial').click();
  await expect(fila.locator('[data-test="historial"] li')).toHaveCount(2);
});

test('caja filtrada por socio y reactivar un socio dado de baja', async ({
  page,
  browser,
}) => {
  await iniciarSesion(page, ADMIN);

  // RF-63: el filtro por socio muestra solo los pagos de ese socio.
  await page.goto('/caja');
  await page.getByRole('button', { name: /Más filtros/ }).click();
  const socio = page.getByLabel('Socio');

  // El filtro se aplica con una pausa: se espera la respuesta ya filtrada
  // antes de mirar la tabla, para no leerla a mitad de refresco.
  const filtrada = page.waitForResponse(
    (r) =>
      r.url().includes('/caja/movimientos?') && r.url().includes('socioId='),
  );
  await socio.selectOption({ label: EMPRESA.nombre });
  await filtrada;

  // Ningún movimiento manual (sin socio) queda en la lista: todas las filas
  // son pagos de cuota.
  const filas = page.locator('tbody tr');
  await expect(filas.first()).toContainText('Pago de cuota');
  await expect(filas.filter({ hasNotText: 'Pago de cuota' })).toHaveCount(0);

  // RF-12: se da de baja y se reactiva; vuelve a entrar con su contraseña.
  const nuevo = await altaDeSocio(page.request, `Reactivable ${unico()}`);

  await page.goto('/socios');
  await page.getByLabel('Buscar socios').fill(nuevo.razonSocial);
  await page.getByTitle('Desactivar socio').click();
  await page.getByRole('button', { name: 'Desactivar', exact: true }).click();
  await expect(page.getByText('Socio desactivado correctamente')).toBeVisible();

  await page
    .getByRole('button', { name: `Reactivar a ${nuevo.razonSocial}` })
    .click();
  await expect(page.getByText('no se reabren')).toBeVisible();
  await page.getByRole('button', { name: 'Reactivar', exact: true }).click();
  await expect(
    page.getByText(`${nuevo.razonSocial} vuelve a estar activo`),
  ).toBeVisible();

  const otra = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
  });
  await iniciarSesion(otra, nuevo);
  await otra.close();
});
