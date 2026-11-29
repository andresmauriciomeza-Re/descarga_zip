import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const { build } = createRequire(import.meta.resolve("vite"))("esbuild");
const compilado = await build({
  entryPoints: [fileURLToPath(new URL("../src/shared/utils/catalog.ts", import.meta.url))],
  bundle: true, write: false, format: "esm", platform: "node",
  plugins: [{
    name: "dependencias-catalogo",
    setup(build) {
      build.onResolve({ filter: /^@\// }, args => ({ path: args.path, namespace: "prueba" }));
      build.onLoad({ filter: /.*/, namespace: "prueba" }, args => ({
        contents: args.path.includes("/assets/")
          ? 'export default "imagen";'
          : 'export const getImageUrl = x => x, IMAGEN_DEFAULT = "", imagenEnApi = () => "", mapearProductoApi = x => x;',
        loader: "js",
      }));
    },
  }],
});
const { productoACatalogo, limiteStockDe } = await import(
  `data:text/javascript;base64,${Buffer.from(compilado.outputFiles[0].text).toString("base64")}`
);

test("el catálogo conserva stock de unidades y porciones por tamaño", () => {
  const bebida = productoACatalogo({ id: "3", idCategoria: "3", nombre: "Bebida", estado: "Disponible", precioUnitario: 1000, stockApi: 8 }, [{ id: "3", nombre: "Bebidas" }]);
  assert.equal(limiteStockDe(bebida), 8);
  const pizza = productoACatalogo({ id: "1", idCategoria: "1", nombre: "Pizza", estado: "Disponible", precioUnitario: 1000, precioGrande: 2000, stockMediana: 12, stockGrande: 9 }, [{ id: "1", nombre: "Pizzas" }]);
  assert.equal(limiteStockDe(pizza, "Mediana"), 12);
  assert.equal(limiteStockDe(pizza, "Grande"), 9);
  assert.equal(limiteStockDe({ ...bebida, stockApi: 0 }), 0);
});

test("ordena insumos por relación de stock y grupo, sin mutar el listado", async () => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL("../src/features/supplies/utils/supplies.ts", import.meta.url))],
    bundle: true, write: false, format: "esm", platform: "node",
  });
  const { ordenarInsumosPorStock } = await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`
  );
  const insumos = [
    { nombre: "Cebolla", stockActual: 1, stockMinimo: 4, estado: "activo" },
    { nombre: "Leche", stockActual: 0, stockMinimo: 0, estado: "activo" },
    { nombre: "Agua", stockActual: 30, stockMinimo: 10, estado: "activo" },
    { nombre: "Aceite", stockActual: 3000, stockMinimo: 1000, estado: "activo" },
    { nombre: "Harina", stockActual: 20, stockMinimo: 10, estado: "activo" },
    { nombre: "Sal", stockActual: 2, stockMinimo: 0, estado: "activo" },
    { nombre: "Orégano", stockActual: 2, estado: "activo" },
    { nombre: "Queso", stockActual: 6, stockMinimo: 6, estado: "activo" },
    { nombre: "Pimienta", stockActual: 2, stockMinimo: 4, estado: "activo" },
    { nombre: "Albahaca", stockActual: 100, stockMinimo: 1, estado: "inactivo" },
  ];
  const original = [...insumos];
  assert.deepEqual(ordenarInsumosPorStock(insumos).map(({ nombre }) => nombre), [
    "Aceite", "Agua", "Harina", "Orégano", "Sal", "Queso", "Pimienta", "Cebolla", "Leche", "Albahaca",
  ]);
  assert.deepEqual(insumos, original);
});
