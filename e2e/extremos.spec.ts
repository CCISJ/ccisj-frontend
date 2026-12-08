import { type Page, expect, test } from '@playwright/test';

import {
  ADMIN,
  API,
  POSTULANTE,
  cerrarSesion,
  iniciarSesion,
  pdf,
  unico,
} from './apoyo';

/**
 * Datos extremos (revisión de diseño del 01/12). Las pantallas se probaban
 * con nombres cortos; con una razón social de 150 caracteres (el máximo del
 * backend), emails y nombres de archivo largos, en el celular la página
 * quedaba más ancha que la pantalla. Estos son valores reales: cooperativas,
 * apellidos compuestos y archivos con el nombre que les pone la gente.
 */
const RAZON_SOCIAL =
  'Cooperativa Agropecuaria de Productores Lecheros y Servicios Múltiples del Departamento de San José (COAPROLESAJ) Sociedad Cooperativa Limitada'.slice(
    0,
    150,
  );
const ARCHIVO =
  'Curriculum_Vitae_Maria_de_los_Angeles_Fernandez_Rodriguez_actualizado_noviembre_2026_version_final.pdf';

/** Cuántos píxeles la página es más ancha que la pantalla. */
function desborde(page: Page) {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

/** En el celular el menú está plegado: se cierra la sesión en pantalla grande. */
async function salir(page: Page, nombre: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await cerrarSesion(page, nombre);
  await page.setViewportSize({ width: 375, height: 812 });
}

async function sinDesborde(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.waitForLoadState('networkidle');

  expect(await desborde(page), `${ruta} se desborda`).toBe(0);
}

test('con datos extremos, nada se desborda en un celular', async ({ page }) => {
  test.setTimeout(120_000);
  const id = unico();
  const emailSocio = `administracion.contable.${id}@productoreslecherosdesanjose.com.uy`;

  await page.setViewportSize({ width: 375, height: 812 });
  await iniciarSesion(page, ADMIN);

  const alta = await page.request.post(`${API}/socios`, {
    data: {
      razonSocial: RAZON_SOCIAL,
      titular: 'María de los Ángeles Fernández Rodríguez de la Fuente',
      giroComercial:
        'Venta al por mayor y menor de insumos agropecuarios, veterinaria y ferretería rural',
      tipo: 'DIRECTIVO',
      rut: `21${id.slice(-10)}`,
      numeroBps: id.slice(-9),
      fechaInicioEmpresa: '1987-03-15',
      fechaAfiliacion: '1990-01-01',
      direccion:
        'Ruta Nacional N.º 3 General José Artigas, kilómetro 94,500, Paraje Rincón del Pino',
      ciudad: 'San José de Mayo',
      celular: '099 123 456',
      telefono: '4342 9999',
      email: emailSocio,
    },
  });
  expect(alta.ok(), await alta.text()).toBe(true);
  const { socioId, passwordInicial } = await alta.json();

  // Una oferta tiene que tener al menos una categoría.
  const [categoria] = await (
    await page.request.get(`${API}/categorias`)
  ).json();

  const oferta = await page.request.post(`${API}/ofertas`, {
    data: {
      socioId,
      titulo:
        'Auxiliar administrativo/a contable con experiencia en liquidación de sueldos, facturación electrónica DGI y planillas BPS — media jornada',
      descripcion: 'Tareas administrativas y contables.',
      ubicacion:
        'Ruta 3 km 94,500, Paraje Rincón del Pino, departamento de San José',
      modalidad: 'HIBRIDO',
      cantidadVacantes: 2,
      fechaCierre: null,
      categoriaIds: [categoria.id],
    },
  });
  expect(oferta.ok(), await oferta.text()).toBe(true);
  const { id: ofertaId } = await oferta.json();

  await sinDesborde(page, `/socios/${socioId}`);
  await sinDesborde(page, `/ofertas/${ofertaId}`);
  await salir(page, ADMIN.nombre);

  // Una postulante con apellido compuesto, email largo y un PDF con nombre largo.
  const persona = {
    nombre: 'María de los Ángeles',
    apellido: 'Fernández Rodríguez de la Fuente Etchegaray',
    email: `maria.de.los.angeles.fernandez.${id}@correo-electronico-uruguay.com.uy`,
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

  await page.goto('/mi-cv');
  await page.getByLabel('Subir CV en PDF').setInputFiles(pdf(ARCHIVO, 'CV'));
  await expect(page.getByText(ARCHIVO)).toBeVisible();
  await sinDesborde(page, '/mi-cv');

  await page.goto(`/ofertas/${ofertaId}`);
  await page.getByLabel(ARCHIVO).check();
  await page.getByRole('button', { name: 'Postularme' }).click();
  await expect(page.getByText('Ya te postulaste a esta oferta.')).toBeVisible();
  await sinDesborde(page, '/mis-postulaciones');

  await salir(page, persona.nombre);

  // La empresa de razón social larga ve su propia ficha entera.
  await iniciarSesion(page, { email: emailSocio, password: passwordInicial });
  await sinDesborde(page, '/mi-empresa');
  await expect(
    page.getByText(RAZON_SOCIAL, { exact: true }).first(),
  ).toBeVisible();
});

test('la búsqueda de socios sigue ahí al abrir uno y volver', async ({
  page,
}) => {
  await iniciarSesion(page, ADMIN);
  await page.goto('/socios');

  await page.getByPlaceholder(/Buscar por empresa/).fill('Espiga');
  await expect(page).toHaveURL(/buscar=Espiga/);

  // La razón social es un enlace: se llega con el teclado.
  const enlace = page.getByRole('link', { name: 'Panadería La Espiga' });
  await enlace.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/socios\/\d+/);

  await page.goBack();
  await expect(page.getByPlaceholder(/Buscar por empresa/)).toHaveValue(
    'Espiga',
  );
  await expect(
    page.getByRole('link', { name: 'Panadería La Espiga' }),
  ).toBeVisible();
});

test('"Saltar al contenido" es lo primero que alcanza el teclado', async ({
  page,
}) => {
  await iniciarSesion(page, ADMIN);
  await page.goto('/socios');
  await expect(
    page.getByRole('heading', { name: 'Socios', level: 1 }),
  ).toBeVisible();

  await page.keyboard.press('Tab');
  const saltar = page.getByRole('link', { name: 'Saltar al contenido' });
  await expect(saltar).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('main#contenido')).toBeFocused();
});

/** Ir al inicio desde el menú lateral: una navegación interna, la que vigila el aviso. */
async function irAlInicio(page: Page) {
  await page
    .getByRole('navigation', { name: 'Menú principal' })
    .getByRole('link', { name: 'Inicio' })
    .click();
}

test('los formularios sin tocar no preguntan al salir', async ({ page }) => {
  // Playwright rechaza solo cualquier confirmación: si un formulario se
  // creyera modificado sin estarlo, la navegación no ocurriría.
  const preguntas: string[] = [];
  page.on('dialog', (dialog) => preguntas.push(dialog.message()));

  await iniciarSesion(page, ADMIN);

  for (const ruta of ['/socios/nuevo', '/gestoria/nueva']) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle');
    await irAlInicio(page);
    await expect(page, `${ruta} no dejó salir`).toHaveURL(/\/$/);
  }

  // Editar un socio: el formulario se llena con lo guardado y no cuenta
  // como cambio.
  await page.goto('/socios');
  await page.getByRole('link', { name: 'Panadería La Espiga' }).click();
  const id = page.url().match(/\/socios\/(\d+)/)?.[1];
  await page.goto(`/socios/${id}/editar`);
  await page.waitForLoadState('networkidle');
  await irAlInicio(page);
  await expect(page).toHaveURL(/\/$/);

  await cerrarSesion(page, ADMIN.nombre);
  await iniciarSesion(page, POSTULANTE);

  for (const ruta of ['/mi-cv', '/mi-perfil']) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle');
    await irAlInicio(page);
    await expect(page, `${ruta} no dejó salir`).toHaveURL(/\/$/);
  }

  expect(preguntas).toEqual([]);
});

test('Mi CV con cambios sin guardar pregunta antes de salir', async ({
  page,
}) => {
  await iniciarSesion(page, POSTULANTE);
  await page.goto('/mi-cv');
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Dirección').fill('Calle nueva 1234, San José');

  await irAlInicio(page);

  await expect(
    page.getByText('Cambios sin guardar', { exact: true }),
  ).toBeVisible();

  await expect(page.getByText(/cambios sin guardar en tu CV/)).toBeVisible();

  await page.getByRole('button', { name: 'Seguir editando' }).click();

  await expect(page).toHaveURL(/\/mi-cv/);

  await expect(page.getByLabel('Dirección')).toHaveValue(
    'Calle nueva 1234, San José',
  );

  await cerrarSesion(page, POSTULANTE.nombre);
});
