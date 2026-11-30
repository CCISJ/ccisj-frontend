import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/auth/LoginView.vue'),
    },

    {
      path: '/registro',
      name: 'registro',
      component: () => import('@/views/auth/RegisterView.vue'),
    },

    {
      path: '/',
      component: () => import('@/views/RootView.vue'),
      children: [
        {
          path: '',
          name: 'home',
          component: () => import('@/views/HomeView.vue'),
        },
        {
          path: 'socios',
          name: 'socios',
          component: () => import('@/views/members/MembersView.vue'),
          meta: {
            roles: ['ADMIN', 'SOCIO'],
            directivoOnly: true,
          },
        },
        {
          path: 'socios/nuevo',
          name: 'socio-nuevo',
          component: () => import('@/views/members/CreateMemberView.vue'),
          meta: {
            roles: ['ADMIN'],
          },
        },
        {
          path: 'socios/:id(\\d+)/editar',
          name: 'socio-editar',
          component: () => import('@/views/members/EditMemberView.vue'),
          meta: {
            roles: ['ADMIN'],
          },
        },
        {
          path: 'socios/:id',
          name: 'socio-detalle',
          component: () => import('@/views/members/MemberDetailView.vue'),
          meta: {
            roles: ['ADMIN', 'SOCIO'],
            directivoOnly: true,
          },
        },
        {
          path: 'mi-empresa',
          name: 'mi-empresa',
          component: () => import('@/views/members/MyCompanyView.vue'),
          meta: {
            roles: ['SOCIO'],
          },
        },
        // La bolsa de trabajo se ve con sesión y sin ella (lo definió el
        // cliente). `publico` la saca del control de sesión; `roles` sigue
        // valiendo para quien sí tiene sesión, así que un socio o la
        // administración no entran acá: tienen sus propias pantallas.
        {
          path: 'ofertas',
          name: 'ofertas',
          component: () => import('@/views/offers/JobOffersView.vue'),
          meta: {
            publico: true,
            roles: ['POSTULANTE', 'ADMIN'],
          },
        },
        {
          path: 'ofertas/:id(\\d+)',
          name: 'oferta-detalle',
          component: () => import('@/views/offers/JobOfferDetailView.vue'),
          meta: {
            publico: true,
            roles: ['POSTULANTE', 'ADMIN'],
          },
        },
        // La administración publica en nombre de una empresa socia (lo pidió
        // el cliente): mismo formulario que la empresa, eligiendo la empresa.
        {
          path: 'ofertas/nueva',
          name: 'oferta-nueva',
          component: () => import('@/views/offers/OfferFormView.vue'),
          meta: { roles: ['ADMIN'] },
        },
        {
          path: 'ofertas/:id(\\d+)/editar',
          name: 'oferta-editar',
          component: () => import('@/views/offers/OfferFormView.vue'),
          meta: { roles: ['ADMIN'] },
        },
        {
          path: 'mis-postulaciones',
          name: 'mis-postulaciones',
          component: () => import('@/views/applicants/MyApplicationsView.vue'),
          meta: {
            roles: ['POSTULANTE'],
          },
        },
        {
          path: 'mi-perfil',
          name: 'mi-perfil',
          component: () => import('@/views/applicants/MyProfileView.vue'),
          meta: {
            roles: ['POSTULANTE'],
          },
        },
        {
          path: 'mi-cv',
          name: 'mi-cv',
          component: () => import('@/views/applicants/MyCvView.vue'),
          meta: {
            roles: ['POSTULANTE'],
          },
        },
        {
          path: 'candidatos',
          name: 'candidatos',
          component: () => import('@/views/applicants/CandidatesView.vue'),
          meta: {
            roles: ['ADMIN', 'SOCIO'],
          },
        },
        {
          path: 'candidatos/:id(\\d+)',
          name: 'candidato-detalle',
          component: () => import('@/views/applicants/CandidateDetailView.vue'),
          meta: {
            roles: ['ADMIN', 'SOCIO'],
          },
        },
        {
          path: 'mis-ofertas',
          name: 'mis-ofertas',
          component: () => import('@/views/offers/MyOffersView.vue'),
          meta: {
            roles: ['SOCIO'],
          },
        },
        {
          path: 'mis-ofertas/nueva',
          name: 'mis-ofertas-nueva',
          component: () => import('@/views/offers/OfferFormView.vue'),
          meta: {
            roles: ['SOCIO'],
          },
        },
        {
          path: 'mis-ofertas/:id(\\d+)/editar',
          name: 'mis-ofertas-editar',
          component: () => import('@/views/offers/OfferFormView.vue'),
          meta: {
            roles: ['SOCIO'],
          },
        },
        {
          // RF-37: la administración consulta todas las postulaciones.
          path: 'postulaciones',
          name: 'postulaciones',
          component: () =>
            import('@/views/applications/AdminApplicationsView.vue'),
          meta: {
            roles: ['ADMIN'],
          },
        },
        {
          path: 'postulaciones-recibidas',
          name: 'postulaciones-recibidas',
          component: () =>
            import('@/views/applications/ReceivedApplicationsView.vue'),
          meta: {
            roles: ['SOCIO'],
          },
        },
        {
          path: 'notificaciones',
          name: 'notificaciones',
          component: () =>
            import('@/views/notifications/NotificationsView.vue'),
        },
        {
          // Para todos los roles: datos de acceso y cambio de contraseña.
          path: 'mi-cuenta',
          name: 'mi-cuenta',
          component: () => import('@/views/account/MyAccountView.vue'),
        },

        // Gestoría: solo para la administración y los socios directivos (lo
        // definió el cliente). La administración escribe; los directivos leen.
        {
          path: 'gestoria',
          name: 'gestoria',
          component: () => import('@/views/gestoria/GestoriaView.vue'),
          meta: { roles: ['ADMIN', 'SOCIO'], directivoOnly: true },
        },
        {
          path: 'gestoria/nueva',
          name: 'gestion-nueva',
          component: () => import('@/views/gestoria/GestionFormView.vue'),
          meta: { roles: ['ADMIN'] },
        },
        {
          path: 'gestoria/:id(\\d+)',
          name: 'gestion-detalle',
          component: () => import('@/views/gestoria/GestionDetailView.vue'),
          meta: { roles: ['ADMIN', 'SOCIO'], directivoOnly: true },
        },
        {
          path: 'gestoria/:id(\\d+)/editar',
          name: 'gestion-editar',
          component: () => import('@/views/gestoria/GestionFormView.vue'),
          meta: { roles: ['ADMIN'] },
        },

        {
          path: 'cuotas',
          name: 'cuotas',
          component: () => import('@/views/fees/FeesView.vue'),
          meta: {
            roles: ['ADMIN'],
          },
        },

        {
          path: 'caja',
          name: 'caja',
          component: () => import('@/views/cash/CashView.vue'),
          meta: {
            roles: ['ADMIN'],
          },
        },

        // Cualquier otra URL dentro del sistema cae acá en vez de dejar la
        // pantalla en blanco.
        {
          path: ':pathMatch(.*)*',
          name: 'not-found',
          component: () => import('@/views/NotFoundView.vue'),
        },
      ],
    },
  ],
});

// Las pantallas de autenticación: se ven sin sesión y, si ya hay sesión, no
// tiene sentido mostrarlas.
const AUTH_PATHS = ['/login', '/registro'];

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  const isAuthPath = AUTH_PATHS.includes(to.path);

  // Una pantalla pública se ve igual con sesión o sin ella, así que no manda a
  // nadie al login ni echa a quien ya entró. Va en `meta` y no en una lista de
  // rutas porque las que llevan parámetro (`/ofertas/12`) no se pueden
  // comparar por igualdad de texto.
  const isPublic = isAuthPath || to.meta.publico === true;

  if (to.path !== '/login') {
    try {
      await auth.initialize();
    } catch {
      return {
        name: 'login',
        query: {
          error: 'conexion',
          volver: to.fullPath,
        },
      };
    }
  } else {
    // También en el login: quien ya tiene la sesión abierta y escribe la
    // dirección a mano va al inicio en vez de ver el formulario. Si el
    // servidor no responde, el login se muestra igual: mandarlo de nuevo al
    // login con `error=conexion` entraría acá otra vez, sin fin.
    try {
      await auth.initialize();
    } catch {
      // El formulario sigue sirviendo para reintentar.
    }
  }

  if (!auth.isAuthenticated && !isPublic) {
    return '/login';
  }

  if (auth.isAuthenticated && isAuthPath) {
    return '/';
  }

  const roles = to.meta.roles as string[] | undefined;

  if (roles && auth.role && !roles.includes(auth.role)) {
    return '/';
  }

  if (
    to.meta.directivoOnly &&
    auth.role === 'SOCIO' &&
    auth.user?.memberType !== 'DIRECTIVO'
  ) {
    return '/';
  }
});

export default router;
