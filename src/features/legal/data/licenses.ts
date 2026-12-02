// Contenido oficial de la página "Licencias y reconocimientos".
// Al cambiar dependencias: actualizar estas tablas y regenerar los avisos con
//   node scripts/legal/generar-avisos.mjs
import type {
  FuenteOficial,
  LicenciaResumen,
  SeccionIndice,
  Servicio,
  TablaDatos,
} from "@/features/legal/types/licenses.types";

export const FECHA_ACTUALIZACION = "27 de noviembre de 2026";
export const FECHA_ACTUALIZACION_ISO = "2026-11-27";
export const URL_AVISOS_TERCEROS = "/legal/THIRD-PARTY-NOTICES.txt";

export const SECCIONES: SeccionIndice[] = [
  { id: "informacion-general", titulo: "1. Información general" },
  { id: "propiedad-intelectual", titulo: "2. Propiedad intelectual" },
  { id: "tecnologias", titulo: "3. Tecnologías y componentes de software" },
  { id: "licencias-terceros", titulo: "4. Licencias de software de terceros" },
  { id: "tipografias-recursos", titulo: "5. Tipografías y recursos visuales" },
  { id: "servicios-externos", titulo: "6. Servicios y plataformas externas" },
  { id: "reconocimientos", titulo: "7. Reconocimientos" },
  { id: "actualizacion", titulo: "8. Consulta y actualización de licencias" },
];

const COLUMNAS_TECNOLOGIA = ["Tecnología", "Versión de referencia", "Licencia"];

export const TABLA_FRONTEND: TablaDatos = {
  titulo: "Tecnologías del frontend",
  columnas: COLUMNAS_TECNOLOGIA,
  filas: [
    ["React", "18.3.1", "MIT", "https://github.com/facebook/react/blob/main/LICENSE"],
    ["React DOM", "18.3.1", "MIT", "https://github.com/facebook/react/blob/main/LICENSE"],
    ["React Router", "7.18.7", "MIT", "https://github.com/remix-run/react-router/blob/main/LICENSE.md"],
    ["Radix UI (26 paquetes directos @radix-ui/react-*)", "1.1.2–2.2.6", "MIT", "https://github.com/radix-ui/primitives/blob/main/LICENSE"],
    ["Lucide React", "0.487.0", "ISC", "https://github.com/lucide-icons/lucide/blob/main/LICENSE"],
    ["Axios", "1.20.0", "MIT", "https://github.com/axios/axios/blob/v1.x/LICENSE"],
    ["Motion", "12.23.24", "MIT", "https://github.com/motiondivision/motion/blob/main/LICENSE.md"],
    ["Recharts", "2.15.2", "MIT", "https://github.com/recharts/recharts/blob/main/LICENSE"],
    ["React Hook Form", "7.55.0", "MIT", "https://github.com/react-hook-form/react-hook-form/blob/master/LICENSE"],
    ["React Day Picker", "8.10.1", "MIT", "https://github.com/gpbl/react-day-picker/blob/main/LICENSE"],
    ["React Resizable Panels", "2.1.7", "MIT", "https://github.com/bvaughn/react-resizable-panels/blob/main/LICENSE.md"],
    ["Date-fns", "3.6.0", "MIT", "https://github.com/date-fns/date-fns/blob/v3.6.0/LICENSE.md"],
    ["ExcelJS", "4.4.0", "MIT", "https://github.com/exceljs/exceljs/blob/master/LICENSE"],
    ["SheetJS (xlsx)", "0.18.5", "Apache 2.0", "https://github.com/SheetJS/sheetjs/blob/master/LICENSE"],
    ["jsPDF", "4.2.1", "MIT", "https://github.com/parallax/jsPDF/blob/master/LICENSE"],
    ["jsPDF AutoTable", "5.0.8", "MIT", "https://github.com/simonbengtsson/jsPDF-AutoTable/blob/master/LICENSE.txt"],
    ["QRCode", "1.5.4", "MIT", "https://github.com/soldair/node-qrcode/blob/master/license"],
    ["Sonner", "2.0.3", "MIT", "https://github.com/emilkowalski/sonner/blob/main/LICENSE.md"],
    ["Next Themes", "0.4.6", "MIT", "https://github.com/pacocoursey/next-themes/blob/main/license.md"],
    ["Embla Carousel React", "8.6.0", "MIT", "https://github.com/davidjerleke/embla-carousel/blob/master/LICENSE"],
    ["Input OTP", "1.4.2", "MIT", "https://github.com/guilhermerodz/input-otp/blob/master/LICENSE"],
    ["CMDK", "1.1.1", "MIT", "https://github.com/pacocoursey/cmdk/blob/main/LICENSE.md"],
    ["Class Variance Authority", "0.7.1", "Apache 2.0", "https://github.com/joe-bell/cva/blob/main/LICENSE"],
    ["CLSX", "2.1.1", "MIT", "https://github.com/lukeed/clsx/blob/master/license"],
    ["Tailwind Merge", "3.2.0", "MIT", "https://github.com/dcastil/tailwind-merge/blob/main/LICENSE.md"],
    ["TW Animate CSS", "1.3.8", "MIT", "https://github.com/Wombosvideo/tw-animate-css/blob/main/LICENSE"],
    ["Vaul", "1.1.2", "MIT", "https://github.com/emilkowalski/vaul/blob/main/LICENSE.md"],
    ["Fontsource Montserrat", "5.3.0", "OFL 1.1", "https://github.com/fontsource/font-files/blob/main/fonts/google/montserrat/LICENSE"],
    ["Fontsource Poppins", "5.3.0", "OFL 1.1", "https://github.com/fontsource/font-files/blob/main/fonts/google/poppins/LICENSE"],
  ],
};

export const TABLA_BACKEND: TablaDatos = {
  titulo: "Tecnologías del backend",
  columnas: COLUMNAS_TECNOLOGIA,
  filas: [
    ["Express", "5.3.0", "MIT", "https://github.com/expressjs/express/blob/master/LICENSE"],
    ["Node-postgres (pg)", "8.23.1", "MIT", "https://github.com/brianc/node-postgres/blob/master/LICENSE"],
    ["JSON Web Token", "9.0.3", "MIT", "https://github.com/auth0/node-jsonwebtoken/blob/master/LICENSE"],
    ["bcryptjs", "3.0.3", "BSD 3-Clause", "https://github.com/dcodeIO/bcrypt.js/blob/main/LICENSE"],
    ["CORS", "2.8.6", "MIT", "https://github.com/expressjs/cors/blob/master/LICENSE"],
    ["dotenv", "18.0.7", "BSD 2-Clause", "https://github.com/motdotla/dotenv/blob/master/LICENSE"],
    ["Multer", "2.4.0", "MIT", "https://github.com/expressjs/multer/blob/main/LICENSE"],
    ["Nodemailer", "10.1.0", "MIT-0", "https://github.com/nodemailer/nodemailer/blob/master/LICENSE"],
    ["Cloudinary SDK", "2.11.0", "MIT", "https://github.com/cloudinary/cloudinary_npm/blob/master/LICENSE"],
    ["QRCode", "1.5.4", "MIT", "https://github.com/soldair/node-qrcode/blob/master/license"],
    ["jsPDF", "4.2.1", "MIT", "https://github.com/parallax/jsPDF/blob/master/LICENSE"],
  ],
};

export const TABLA_EXTERNAS: TablaDatos = {
  titulo: "Tecnologías externas y código incorporado",
  columnas: COLUMNAS_TECNOLOGIA,
  filas: [
    ["Node.js", "18 o superior (requisito del backend)", "Licencia MIT y avisos de Node.js", "https://github.com/nodejs/node/blob/main/LICENSE"],
    ["PostgreSQL", "No especificada en los repositorios", "PostgreSQL License", "https://www.postgresql.org/about/licence/"],
    ["shadcn/ui", "Código incorporado al proyecto", "MIT", "https://github.com/shadcn-ui/ui/blob/main/LICENSE.md"],
  ],
};

export const TABLA_HERRAMIENTAS: TablaDatos = {
  titulo: "Herramientas complementarias de desarrollo",
  columnas: COLUMNAS_TECNOLOGIA,
  filas: [
    ["TypeScript", "7.0.2", "Apache 2.0", "https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt"],
    ["Vite", "6.3.5", "MIT", "https://github.com/vitejs/vite/blob/main/LICENSE"],
    ["Tailwind CSS", "4.1.12", "MIT", "https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE"],
    ["@vitejs/plugin-react", "4.7.0", "MIT", "https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/LICENSE"],
    ["@tailwindcss/vite", "4.1.12", "MIT", "https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE"],
    ["Vite Plugin PWA", "2.0.0", "MIT", "https://github.com/vite-pwa/vite-plugin-pwa/blob/main/LICENSE"],
    ["Playwright", "1.63.0", "Apache 2.0", "https://github.com/microsoft/playwright/blob/main/LICENSE"],
    ["Sharp", "0.35.5", "Apache 2.0", "https://github.com/lovell/sharp/blob/main/LICENSE"],
    ["libvips (10 paquetes @img/sharp-libvips-*)", "1.3.4", "LGPL 3.0 o posterior", "https://www.npmjs.com/package/@img/sharp-libvips-linux-x64"],
    ["@types/qrcode", "1.5.6", "MIT", "https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/LICENSE"],
    ["@types/react", "19.3.0", "MIT", "https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/LICENSE"],
    ["@types/react-dom", "19.3.0", "MIT", "https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/LICENSE"],
  ],
};

const spdx = (id: string) => `https://spdx.org/licenses/${id}.html`;

export const LICENCIAS: LicenciaResumen[] = [
  { nombre: "MIT", ambito: "produccion", url: spdx("MIT"), resumen: "permite utilizar, modificar y distribuir software conservando los avisos correspondientes.", uso: "frontend, backend y herramientas de desarrollo", ejemplos: "React, Express, Vite y jszip" },
  { nombre: "ISC", ambito: "produccion", url: spdx("ISC"), resumen: "permite utilizar, modificar y distribuir software conservando sus avisos correspondientes.", uso: "frontend, backend y herramientas de desarrollo", ejemplos: "Lucide React, d3-array e inherits" },
  { nombre: "Apache 2.0", ambito: "produccion", url: spdx("Apache-2.0"), resumen: "permite el uso, la modificación y la distribución conforme a sus condiciones y avisos legales.", uso: "frontend, backend y herramientas de desarrollo", ejemplos: "SheetJS, DOMPurify, Playwright y Sharp" },
  { nombre: "BSD 3-Clause", ambito: "produccion", url: spdx("BSD-3-Clause"), resumen: "permite reutilizar y distribuir software bajo condiciones de conservación de avisos y del nombre de sus autores.", uso: "frontend, backend y herramientas de desarrollo", ejemplos: "bcryptjs, qs y d3-ease" },
  { nombre: "Zlib", ambito: "produccion", url: spdx("Zlib"), resumen: "permite el uso y la modificación bajo determinadas condiciones de autoría y distribución.", uso: "frontend y backend; junto con MIT en pako", ejemplos: "pako" },
  { nombre: "OFL 1.1", ambito: "produccion", url: spdx("OFL-1.1"), resumen: "permite utilizar, modificar y distribuir tipografías conforme a sus condiciones.", uso: "frontend", ejemplos: "Fontsource Montserrat y Fontsource Poppins" },
  { nombre: "BSD 2-Clause", ambito: "produccion", url: spdx("BSD-2-Clause"), resumen: "permite reutilizar y distribuir software conservando sus avisos y la exención de responsabilidad.", uso: "backend y herramientas de desarrollo", ejemplos: "dotenv, esutils y regjsparser" },
  { nombre: "MIT-0", ambito: "produccion", url: spdx("MIT-0"), resumen: "licencia permisiva sin el requisito habitual de atribución de MIT.", uso: "backend", ejemplos: "Nodemailer" },
  { nombre: "Zero-Clause BSD", ambito: "produccion", url: spdx("0BSD"), resumen: "licencia permisiva sin las obligaciones habituales de atribución.", uso: "frontend", ejemplos: "tslib" },
  { nombre: "The Unlicense", ambito: "produccion", url: spdx("Unlicense"), resumen: "dedica el software al dominio público o concede un permiso alternativo de uso.", uso: "frontend", ejemplos: "big-integer" },
  { nombre: "Mozilla Public License 2.0", ambito: "desarrollo", url: spdx("MPL-2.0"), resumen: "establece obligaciones específicas sobre los archivos cubiertos cuando se distribuyen.", uso: "solo herramientas de desarrollo", ejemplos: "Lightning CSS y sus binarios de plataforma" },
  { nombre: "GNU Lesser General Public License 3.0 o posterior", ambito: "desarrollo", url: spdx("LGPL-3.0-or-later"), resumen: "permite utilizar las bibliotecas bajo determinadas condiciones de modificación y distribución.", uso: "solo herramientas de desarrollo", ejemplos: "binarios @img/sharp-libvips-* de Sharp" },
  { nombre: "Blue Oak Model License 1.0.0", ambito: "desarrollo", url: spdx("BlueOak-1.0.0"), resumen: "licencia permisiva con condiciones de conservación de avisos.", uso: "solo herramientas de desarrollo", ejemplos: "@isaacs/cliui, chownr y jackspeak" },
  { nombre: "Creative Commons Attribution 4.0", ambito: "desarrollo", url: spdx("CC-BY-4.0"), resumen: "permite reutilizar contenido proporcionando la atribución correspondiente.", uso: "solo herramientas de desarrollo", ejemplos: "caniuse-lite" },
];

export const FUENTES_OFICIALES: FuenteOficial[] = [
  { nombre: "Montserrat", url: "https://github.com/google/fonts/blob/main/ofl/montserrat/OFL.txt" },
  { nombre: "Poppins", url: "https://github.com/google/fonts/blob/main/ofl/poppins/OFL.txt" },
  { nombre: "Google Fonts", url: "https://fonts.google.com/" },
  { nombre: "Unsplash", url: "https://unsplash.com/license" },
  { nombre: "Lucide", url: "https://lucide.dev/license" },
  { nombre: "shadcn/ui", url: "https://github.com/shadcn-ui/ui/blob/main/LICENSE.md" },
];

export const SERVICIOS: Servicio[] = [
  {
    nombre: "Cloudinary",
    descripcion:
      "Utilizado para el almacenamiento y gestión de imágenes, documentos y archivos relacionados con las operaciones del aplicativo.",
    terminos: "https://cloudinary.com/tou",
  },
  {
    nombre: "Google y Gmail",
    descripcion:
      "Utilizados para la distribución de recursos tipográficos y el envío de comunicaciones electrónicas asociadas a los procesos de autenticación y notificación.",
    terminos: "https://policies.google.com/terms",
  },
];
