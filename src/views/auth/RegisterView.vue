<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import { useRoute, useRouter } from 'vue-router';

import logoVerde from '@/assets/CCISJ logo sin fondo - Letras verdes.png';
import {
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  Phone,
  UserRound,
} from 'lucide-vue-next';

import CategoryPicker from '@/components/CategoryPicker.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';

import {
  PASSWORD_HINT,
  PASSWORD_MAX,
  PASSWORD_MIN,
} from '@/services/accountService';
import {
  type ActiveCategory,
  getActiveCategories,
} from '@/services/categoriesService';

import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

// A dónde ir después de crear la cuenta. Quien llega desde una oferta de la
// bolsa pública vuelve a esa oferta en vez de caer en el inicio. Solo rutas
// internas: `//otro-sitio.com` también empieza con "/" y llevaría afuera.
function redirectTarget() {
  const target = route.query.volver;

  return typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.startsWith('/registro')
    ? target
    : '/';
}

const form = reactive({
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  password: '',
  confirmPassword: '',
  // Vacía = todas, que es lo que viene marcado.
  categoriaIds: [] as number[],
});

const categories = ref<ActiveCategory[]>([]);

// Si no cargan, el registro sigue igual y recibe todas.
onMounted(async () => {
  try {
    categories.value = await getActiveCategories();
  } catch {
    categories.value = [];
  }
});

const error = ref('');
const showPassword = ref(false);
const loading = ref(false);

const inputClass =
  'w-full rounded-xl border border-ccisj-line bg-white shadow-card py-3 pl-10 pr-4 text-base text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-ccisj focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70';

// Las mismas reglas que valida el backend; acá solo para avisar antes de enviar.
const passwordChecks = computed(() => [
  {
    label: `Al menos ${PASSWORD_MIN} caracteres`,
    ok: form.password.length >= PASSWORD_MIN,
  },
  {
    label: 'Al menos una letra y un número',
    ok: /\p{L}/u.test(form.password) && /\p{Nd}/u.test(form.password),
  },
]);

function validate() {
  if (
    !form.nombre.trim() ||
    !form.apellido.trim() ||
    !form.email.trim() ||
    !form.telefono.trim()
  ) {
    return 'Completá nombre, apellido, correo electrónico y teléfono.';
  }

  if (passwordChecks.value.some((check) => !check.ok)) {
    return 'La contraseña no cumple los requisitos.';
  }

  if (form.password.length > PASSWORD_MAX) {
    return `La contraseña no puede superar los ${PASSWORD_MAX} caracteres.`;
  }

  if (form.password !== form.confirmPassword) {
    return 'Las contraseñas no coinciden.';
  }

  return '';
}

async function handleRegister() {
  if (loading.value) return;

  error.value = validate();

  if (error.value) return;

  loading.value = true;

  try {
    await auth.register({
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      email: form.email.trim(),
      telefono: form.telefono.trim(),
      password: form.password,
      categoriaIds: form.categoriaIds,
    });

    await router.replace(redirectTarget());
  } catch (err) {
    error.value =
      err instanceof Error ? err.message : 'Error al crear la cuenta';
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
        <h1 class="text-4xl font-bold leading-tight">Bolsa de trabajo</h1>

        <p class="mt-5 text-base leading-relaxed text-blanco/75">
          Creá tu cuenta para postularte a las ofertas laborales de las empresas
          socias del Centro Comercial e Industrial de San José.
        </p>
      </div>

      <p class="text-sm text-blanco">
        © 2026 Centro Comercial e Industrial de San José
      </p>
    </section>

    <!-- Registro -->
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
            Crear cuenta
          </h2>

          <p class="mt-2 text-base text-slate-600">
            Registrate como postulante para buscar trabajo.
          </p>
        </div>

        <form class="space-y-5" novalidate @submit.prevent="handleRegister">
          <!-- Nombre y apellido -->
          <div class="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                for="nombre"
                class="mb-2 block text-base font-medium text-slate-700"
              >
                Nombre
              </label>

              <div class="relative">
                <UserRound
                  class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
                />

                <input
                  id="nombre"
                  v-model="form.nombre"
                  type="text"
                  placeholder="Juan"
                  autocomplete="given-name"
                  maxlength="100"
                  :disabled="loading"
                  :class="inputClass"
                  @input="error = ''"
                />
              </div>
            </div>

            <div>
              <label
                for="apellido"
                class="mb-2 block text-base font-medium text-slate-700"
              >
                Apellido
              </label>

              <div class="relative">
                <UserRound
                  class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
                />

                <input
                  id="apellido"
                  v-model="form.apellido"
                  type="text"
                  placeholder="Pérez"
                  autocomplete="family-name"
                  maxlength="100"
                  :disabled="loading"
                  :class="inputClass"
                  @input="error = ''"
                />
              </div>
            </div>
          </div>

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
                v-model="form.email"
                spellcheck="false"
                type="email"
                placeholder="correo@ejemplo.com"
                autocomplete="email"
                autocapitalize="none"
                maxlength="255"
                :disabled="loading"
                :class="inputClass"
                @input="error = ''"
              />
            </div>
          </div>

          <!-- Teléfono -->
          <div>
            <label
              for="telefono"
              class="mb-2 block text-base font-medium text-slate-700"
            >
              Teléfono
            </label>

            <div class="relative">
              <Phone
                class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
              />

              <input
                id="telefono"
                v-model="form.telefono"
                type="tel"
                placeholder="099 123 456"
                autocomplete="tel"
                maxlength="50"
                :disabled="loading"
                :class="inputClass"
                @input="error = ''"
              />
            </div>
          </div>

          <!-- Contraseña -->
          <div>
            <label
              for="password"
              class="mb-2 block text-base font-medium text-slate-700"
            >
              Contraseña
            </label>

            <div class="relative">
              <Lock
                class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
              />

              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="••••••••••"
                autocomplete="new-password"
                :maxlength="PASSWORD_MAX"
                :disabled="loading"
                :class="[inputClass, 'pr-11']"
                aria-describedby="password-rules"
                @input="error = ''"
              />

              <button
                type="button"
                :disabled="loading"
                :aria-label="
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                "
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 transition hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-4.5 w-4.5" />
                <Eye v-else class="h-4.5 w-4.5" />
              </button>
            </div>

            <ul id="password-rules" class="mt-2 space-y-1 text-sm">
              <li
                v-for="check in passwordChecks"
                :key="check.label"
                :class="check.ok ? 'text-ccisj-ink' : 'text-slate-600'"
              >
                {{ check.ok ? '✓' : '•' }} {{ check.label }}
              </li>
            </ul>
            <p class="mt-1 text-sm text-slate-600">{{ PASSWORD_HINT }}</p>
          </div>

          <!-- Confirmar contraseña -->
          <div>
            <label
              for="confirmPassword"
              class="mb-2 block text-base font-medium text-slate-700"
            >
              Repetir contraseña
            </label>

            <div class="relative">
              <Lock
                class="absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-600"
              />

              <input
                id="confirmPassword"
                v-model="form.confirmPassword"
                :type="showPassword ? 'text' : 'password'"
                placeholder="••••••••••"
                autocomplete="new-password"
                :maxlength="PASSWORD_MAX"
                :disabled="loading"
                :class="inputClass"
                @input="error = ''"
              />
            </div>
          </div>

          <!-- Categorías -->
          <div v-if="categories.length > 0">
            <p class="mb-1 text-base font-medium text-slate-700">
              ¿Qué rubros te interesan?
            </p>

            <p class="mb-3 text-sm text-slate-600">
              En Ofertas laborales vas a ver primero las de estos rubros. Tocá
              para marcar o desmarcar; lo podés cambiar después en Mi perfil.
            </p>

            <CategoryPicker
              v-model="form.categoriaIds"
              :categories="categories"
              :disabled="loading"
            />
          </div>

          <!-- Error -->
          <p
            v-if="error"
            role="alert"
            class="rounded-xl bg-red-50 px-4 py-3 text-base text-red-700"
          >
            {{ error }}
          </p>

          <button
            type="submit"
            :disabled="loading"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-ccisj px-4 py-3 font-semibold text-blanco transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LoaderCircle v-if="loading" class="h-4 w-4 animate-spin" />

            {{ loading ? 'Creando cuenta…' : 'Crear cuenta' }}
          </button>
        </form>

        <p class="mt-8 text-center text-base text-slate-600">
          ¿Ya tenés cuenta?
          <RouterLink
            to="/login"
            class="font-semibold text-ccisj-ink hover:underline"
          >
            Iniciá sesión
          </RouterLink>
        </p>
      </div>
    </section>
  </div>
</template>
