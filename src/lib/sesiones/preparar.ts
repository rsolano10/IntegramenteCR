// «Preparemos el momento»: qué es necesario y qué es opcional. Sin marcarlo
// en el guion, lo decide el texto: lo condicional («si lo usa», «solo si se
// la indicaron», «si cuesta…», «para la versión sentada») o una alternativa
// («O el calendario del celular») es opcional; lo demás, necesario.
import type { Item } from "./tipos";

const CONDICIONAL = /(^|[\s,(])(solo\s+)?si\s|para la versión|^o\s/i;

export function esOpcional(it: Item): boolean {
  return it.opcional ?? CONDICIONAL.test(it.texto.trim());
}
