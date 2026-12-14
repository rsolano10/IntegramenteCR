import UIKit
import Capacitor

// El controlador de la app: el de Capacitor, más el gesto de iPhone de
// deslizar desde el borde izquierdo para volver a la pantalla anterior
// (la app usa el historial del navegador, así que el gesto vuelve igual
// que el botón «‹» del encabezado).
//
// Durante una actividad (…/pasos) y en las alertas, el gesto se apaga: un
// roce con el borde en medio de un juego no saca a la persona de la sesión.
// Ahí se sale con la ✕, que pregunta antes. La app avisa cada cambio de
// pantalla al historial, así que alcanza con mirar la dirección.
class ViewController: CAPBridgeViewController {
    private var observador: NSKeyValueObservation?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // El widget «Hoy» recibe los datos de la app por este complemento.
        bridge?.registerPluginInstance(WidgetHoyPlugin())
        guard let webView = webView else { return }
        ajustarGesto(webView.url)
        observador = webView.observe(\.url, options: [.new]) { [weak self] vista, _ in
            self?.ajustarGesto(vista.url)
        }
    }

    private func ajustarGesto(_ url: URL?) {
        let ruta = url?.path ?? ""
        let enActividad = ruta.hasSuffix("/pasos") || ruta.contains("/alerta")
        webView?.allowsBackForwardNavigationGestures = !enActividad
    }

    deinit {
        observador?.invalidate()
    }
}
