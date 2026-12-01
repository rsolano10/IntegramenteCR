import UIKit
import Capacitor

// El controlador de la app: el de Capacitor, más el gesto de iPhone de
// deslizar desde el borde izquierdo para volver a la pantalla anterior
// (la app usa el historial del navegador, así que el gesto vuelve igual
// que el botón «‹» del encabezado).
class ViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.allowsBackForwardNavigationGestures = true
    }
}
