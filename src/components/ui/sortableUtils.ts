let lastDragEnd = 0;

export const markDragEnd = () => {
  lastDragEnd = Date.now();
};

/** True justo después de soltar: evita que el toque final cuente como clic en la fila. */
export const justDragged = () => Date.now() - lastDragEnd < 300;

/** Mueve un elemento de `from` a `to` sin mutar el arreglo. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
