import UIKit
import Capacitor
import AVFoundation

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
        // El audio de los juegos de movimiento (AirPlay con la cámara encendida).
        bridge?.registerPluginInstance(AudioJuegoPlugin())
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

// Juegos de movimiento con cámara: al encender la cámara, WebKit puede pasar
// la sesión de audio de la app a «grabar y reproducir», que por defecto no
// sale por AirPlay (al duplicar la pantalla en la TV el sonido se quedaba en
// el teléfono). Mientras el juego está abierto, cada cambio de ruta o de
// categoría se corrige: «reproducción», o «grabar y reproducir» con AirPlay,
// Bluetooth y el parlante permitidos. El juego no usa el micrófono.
@objc(AudioJuegoPlugin)
public class AudioJuegoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AudioJuegoPlugin"
    public let jsName = "AudioJuego"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "activar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "desactivar", returnType: CAPPluginReturnPromise)
    ]
    private var activo = false
    private var observador: NSObjectProtocol?

    @objc func activar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.activo = true
            if self.observador == nil {
                self.observador = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
                    self?.asegurar()
                }
            }
            self.asegurar()
            call.resolve(self.estado())
        }
    }

    @objc func desactivar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.activo = false
            if let o = self.observador { NotificationCenter.default.removeObserver(o) }
            self.observador = nil
            // Como al abrir la app: reproducción.
            let s = AVAudioSession.sharedInstance()
            if s.category != .playAndRecord { try? s.setCategory(.playback, mode: .default, options: []) }
            call.resolve()
        }
    }

    private func asegurar() {
        guard activo else { return }
        let s = AVAudioSession.sharedInstance()
        if s.category == .playAndRecord {
            let quiero: AVAudioSession.CategoryOptions = [.allowAirPlay, .allowBluetoothA2DP, .defaultToSpeaker]
            // Los modos de llamada no dejan usar AirPlay.
            let llamada = s.mode == .voiceChat || s.mode == .videoChat
            if !s.categoryOptions.isSuperset(of: quiero) || llamada {
                try? s.setCategory(.playAndRecord, mode: llamada ? .default : s.mode, options: s.categoryOptions.union(quiero))
            }
        } else if s.category != .playback {
            try? s.setCategory(.playback, mode: .default, options: [])
        }
        try? s.setActive(true)
    }

    private func estado() -> [String: Any] {
        let s = AVAudioSession.sharedInstance()
        let salidas = s.currentRoute.outputs.map { salida -> String in
            switch salida.portType {
            case .airPlay: return "airplay"
            case .builtInSpeaker: return "parlante"
            case .builtInReceiver: return "auricular"
            case .HDMI: return "hdmi"
            case .bluetoothA2DP, .bluetoothLE, .bluetoothHFP: return "bluetooth"
            case .headphones: return "audifonos"
            default: return salida.portType.rawValue
            }
        }
        return ["categoria": s.category.rawValue, "salidas": salidas]
    }
}
