<script setup lang="ts">
import { computed, ref } from 'vue';

import { useRoute, useRouter } from 'vue-router';

import logoVerde from '@/assets/CCISJ logo sin fondo - Letras verdes.png';
import { Eye, EyeOff, LoaderCircle, Lock, Mail } from 'lucide-vue-next';

import ThemeToggle from '@/components/ThemeToggle.vue';

import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

// Llegó acá porque la sesión dejó de valer mientras usaba el sistema.
const sessionExpired = computed(() => route.query.sesion === 'vencida');

const connectionError = computed(() => route.query.error === 'conexion');
const retrying = ref(false);
const retryError = ref('');

async function retrySession() {
  if (retrying.value) return;

  retrying.value = true;
  retryError.value = '';

  try {
    await auth.initialize();

    if (auth.isAuthenticated) {
      await router.replace(redirectTarget());
    } else {
      await router.replace({ name: 'login' });
    }
  } catch {
    retryError.value =
      'Todavía no pudimos conectar con el servidor. Intentá nuevamente.';
  } finally {
    retrying.value = false;
  }
}

// A dónde volver después de entrar. Solo rutas internas: `//otro-sitio.com`
// también empieza con "/" y llevaría afuera.
function redirectTarget() {
  const target = route.query.volver;

  return typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.startsWith('/login')
    ? target
    : '/';
}

const email = ref('');
const password = ref('');
const error = ref('');
const showPassword = ref(false);
const showForgotHelp = ref(false);
const loading = ref(false);

async function handleLogin() {
  if (loading.value) return;

  error.value = '';
  loading.value = true;

  try {
    await auth.login(email.value.trim(), password.value);
    await router.replace(redirectTarget());
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Error al iniciar sesión';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="flex min-h-screen bg-slate-50">
    <!-- Panel izquierdo -->
    <section
      class="hidden w-1/2 flex-col justify-between bg-ccisj-deep p-12 text-blanco lg:flex"
    >
      <div>
        <img
          :src="logoVerde"
          width="798"
          height="330"
          alt="Centro Comercial e Industrial de San José"
          class="w-56 brightness-0 invert"
        />
      </div>

      <div class="max-w-lg">
        <h1 class="text-4xl font-bold leading-tight">
          Centro Comercial e Industrial de San José
        </h1>

        <p class="mt-5 text-base leading-relaxed text-blanco/75">
          Plataforma de gestión para socios, empresas y postulantes.
        </p>
      </div>

      <p class="text-sm text-blanco">
        © 2026 Centro Comercial e Industrial de San José
      </p>
    </section>

    <!-- Login -->
    <section
      class="relative flex flex-1 items-center justify-center px-6 py-12"
    >
      <ThemeToggle compacto class="absolute right-4 top-4" />
      <div class="w-full max-w-md">
        <!-- Logo mobile -->
        <div class="mb-10 lg:hidden">
          <img
            :src="logoVerde"
            width="798"
            height="330"
            alt="Centro Comercial e Industrial de San José"
            class="mx-auto w-52 dark:brightness-0 dark:invert"
          />
        </div>

        <div class="mb-8">
          <h2 class="text-3xl font-bold tracking-tight text-slate-900">
            Iniciar sesión
          </h2>

          <p class="mt-2 text-base text-slate-600">
            Ingresá tus datos para acceder al sistema.
          </p>

          <p
            v-if="sessionExpired && !error"
            role="status"
            class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-800"
          >
            Tu sesión se cerró. Volvé a iniciar sesión para continuar.
          </p>

          <div
            v-if="connectionError"
            role="alert"
            class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-800"
          >
            <p>
              No pudimos verificar tu sesión. Puede haber un problema de
              conexión con el servidor.
            </p>

            <button
              type="button"
              :disabled="retrying"
              class="mt-3 font-semibold underline disabled:opacity-50"
              @click="retrySession"
            >
              {{ retrying ? 'Reintentando…' : 'Reintentar conexión' }}
            </button>

            <p v-if="retryError" class="mt-2 text-base text-red-700">
              {{ retryError }}
            </p>
          </div>
        </div>

        <form class="space-y-5" @submit.prevent="handleLogin">
          <!-- Email -->
          <div>
            <label
              for="email"
              class="mb-2 block text-base font-medium text-slate-700"
            >
              Correo electrónico
            </label>

            <div class="relative">
              <Mail
                class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
              />

              <input
                id="email"
                v-model="email"
                spellcheck="false"
                type="email"
                placeholder="correo@ejemplo.com"
                autocomplete="email"
                autocapitalize="none"
                :disabled="loading"
                class="w-full rounded-xl border border-ccisj-line bg-white shadow-card py-3 pl-10 pr-4 text-base text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-ccisj focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
                @input="error = ''"
              />
            </div>
          </div>

          <!-- Password -->
          <div>
            <div class="mb-2 flex items-center justify-between">
              <label
                for="password"
                class="text-base font-medium text-slate-700"
              >
                Contraseña
              </label>

              <button
                type="button"
                class="text-sm font-medium text-ccisj-ink hover:underline"
                :aria-expanded="showForgotHelp"
                aria-controls="forgot-help"
                @click="showForgotHelp = !showForgotHelp"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            <!-- No hay recuperación por email: la administración asigna una
                 contraseña nueva (definido por el cliente). -->
            <p
              v-if="showForgotHelp"
              id="forgot-help"
              class="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-600"
            >
              Comunicate con la administración del Centro Comercial: te van a
              asignar una contraseña nueva.
            </p>

            <div class="relative">
              <Lock
                class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
              />

              <input
                id="password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="••••••••"
                autocomplete="current-password"
                :disabled="loading"
                class="w-full rounded-xl border border-ccisj-line bg-white shadow-card py-3 pl-10 pr-11 text-base text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-ccisj focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
                @input="error = ''"
              />

              <button
                :aria-label="
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                "
                :aria-pressed="showPassword"
                type="button"
                :disabled="loading"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 transition hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-4.5 w-4.5" />
                <Eye v-else class="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          <!-- Error -->
          <p
            v-if="error"
            class="rounded-xl bg-red-50 px-4 py-3 text-base text-red-700"
          >
            {{ error }}
          </p>

          <!-- Login -->
          <button
            type="submit"
            :disabled="loading"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-ccisj px-4 py-3 font-semibold text-blanco transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LoaderCircle v-if="loading" class="h-4 w-4 animate-spin" />

            {{ loading ? 'Iniciando sesión…' : 'Iniciar sesión' }}
          </button>
        </form>

        <!-- Solo los postulantes se registran solos: las cuentas de socio las
             crea la administración. -->
        <p class="mt-8 text-center text-base text-slate-600">
          ¿Buscás trabajo?
          <RouterLink
            to="/registro"
            class="font-semibold text-ccisj-ink hover:underline"
          >
            Registrate acá
          </RouterLink>
        </p>

        <!-- Las ofertas se ven sin cuenta (definido por el cliente): desde el
             login hay que poder llegar a la bolsa de trabajo. -->
        <p class="mt-2 text-center text-base text-slate-600">
          <RouterLink
            to="/ofertas"
            class="font-medium text-slate-600 hover:text-ccisj-ink hover:underline"
          >
            Ver las ofertas laborales sin ingresar
          </RouterLink>
        </p>
      </div>
    </section>
  </div>
</template>
