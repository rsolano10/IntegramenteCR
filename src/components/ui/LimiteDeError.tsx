import { Component, type ReactNode } from "react";
import { Button } from "./Button";

// Cuando una pantalla no llega a dibujarse (un archivo que no bajó por la
// conexión, o que cambió con una versión nueva mientras la página estaba
// abierta), React quitaba todo y quedaba en blanco. Acá se dice y se ofrece
// salida. «Reintentar» recarga la página: un archivo que falló no se vuelve
// a pedir solo. Al cambiar de ruta se vuelve a intentar.
interface Props {
  ruta: string;
  inicio: { texto: string; href: string };
  children: ReactNode;
}

interface Estado {
  fallo: boolean;
  ruta: string;
}

export class LimiteDeError extends Component<Props, Estado> {
  state: Estado = { fallo: false, ruta: this.props.ruta };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  static getDerivedStateFromProps(props: Props, estado: Estado) {
    return props.ruta === estado.ruta ? null : { fallo: false, ruta: props.ruta };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    const { texto, href } = this.props.inicio;
    return (
      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-[560px] px-5 py-12 focus:outline-none sm:px-8">
        <div role="alert">
          <h1 className="m-0 mb-2 font-serif text-[28px] font-normal leading-tight text-tinta">Esta pantalla no cargó</h1>
          <p className="m-0 mb-6 text-[18px] leading-relaxed text-tinta-suave">Puede ser la conexión. Probá de nuevo en un momento.</p>
        </div>
        <div className="grid gap-3 sm:flex">
          <Button variant="principal" onClick={() => window.location.reload()}>
            Reintentar
          </Button>
          <Button variant="secondary" onClick={() => window.location.assign(href)}>
            {texto}
          </Button>
        </div>
      </main>
    );
  }
}
