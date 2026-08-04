import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Patrón de fetch en useEffect con estado de carga manual.
    // react-hooks v6 lo marca por diseño: traza todo setState alcanzable
    // desde el efecto, incluidos los posteriores al await, así que no hay
    // forma de satisfacer la regla sin abandonar el patrón.
    // Pendiente de migrar a TanStack Query, que lo elimina de raíz.
    files: ['src/hooks/**/*.{ts,tsx}', 'src/components/DireccionBuscador.tsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])