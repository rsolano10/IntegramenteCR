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
public class AudioJuegoPlugin: CAPPlugin, CAPBridgedPlugin, AVAudioPlayerDelegate {
    // El sonido de los juegos de movimiento lo reproduce la app (no la página):
    // con la cámara prendida, WebKit pasa el audio de la página a un modo de
    // grabación que iOS deja en el teléfono, y no sale por AirPlay. Acá la
    // sesión queda en «reproducción» (no mezclable, como el resto de la app)
    // y sigue la salida del sistema: AirPlay, parlante o Bluetooth.
    // Canales: «efecto» (varios a la vez), «voz» (una frase; avisa al
    // terminar con su ficha) y «musica» (en bucle).
    public let identifier = "AudioJuegoPlugin"
    public let jsName = "AudioJuego"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "activar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "desactivar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cargar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "tocar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "volumen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "parar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pantalla", returnType: CAPPluginReturnPromise)
    ]
    private var activo = false
    private var observador: NSObjectProtocol?
    private var datos: [String: Data] = [:]
    private var efectos: [AVAudioPlayer] = []
    private var voz: AVAudioPlayer?
    private var fichaVoz = 0
    private var musica: AVAudioPlayer?
    private var tvAntes = false
    private var observadoresPantalla: [NSObjectProtocol] = []

    // «Ver en la TV»: la app no puede prender «Duplicar pantalla» (solo la
    // persona, desde el Centro de control), pero sí darse cuenta de que la
    // pantalla ya está en la TV para confirmarlo en el juego (evento
    // «pantalla» con {tv}).
    override public func load() {
        let centro = NotificationCenter.default
        let nombres: [Notification.Name] = [UIScreen.didConnectNotification, UIScreen.didDisconnectNotification, UIScreen.capturedDidChangeNotification, AVAudioSession.routeChangeNotification]
        observadoresPantalla = nombres.map { nombre in
            centro.addObserver(forName: nombre, object: nil, queue: .main) { [weak self] _ in self?.avisarPantalla() }
        }
        tvAntes = enTV()
    }

    private func enTV() -> Bool {
        // Duplicar pantalla: aparece una segunda pantalla, o la principal queda
        // «capturada» con la salida de audio en AirPlay.
        if UIScreen.screens.count > 1 { return true }
        let airplay = AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .airPlay }
        return UIScreen.main.isCaptured && airplay
    }

    private func avisarPantalla() {
        let tv = enTV()
        guard tv != tvAntes else { return }
        tvAntes = tv
        notifyListeners("pantalla", data: ["tv": tv])
    }

    @objc func pantalla(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["tv": self.enTV()])
        }
    }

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
            self.efectos.forEach { $0.stop() }
            self.efectos.removeAll()
            self.voz?.stop()
            self.voz = nil
            self.musica?.stop()
            self.musica = nil
            self.datos.removeAll()
            let s = AVAudioSession.sharedInstance()
            if s.category != .playAndRecord { try? s.setCategory(.playback, mode: .default, options: []) }
            call.resolve()
        }
    }

    // Guarda un audio (WAV o MP3, en base64) con su id.
    @objc func cargar(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("datos"), let d = Data(base64Encoded: b64) else {
            call.reject("Faltan datos")
            return
        }
        DispatchQueue.main.async {
            self.datos[id] = d
            call.resolve()
        }
    }

    @objc func tocar(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        let canal = call.getString("canal") ?? "efecto"
        let vol = Float(call.getDouble("volumen") ?? 1)
        let ficha = call.getInt("ficha") ?? 0
        DispatchQueue.main.async {
            guard let d = self.datos[id], let p = try? AVAudioPlayer(data: d) else {
                call.reject("Sin audio")
                return
            }
            self.asegurar()
            p.volume = vol
            switch canal {
            case "voz":
                self.voz?.delegate = nil
                self.voz?.stop()
                self.voz = p
                self.fichaVoz = ficha
                p.delegate = self
            case "musica":
                self.musica?.stop()
                p.numberOfLoops = -1
                self.musica = p
            default:
                self.efectos.removeAll { !$0.isPlaying }
                self.efectos.append(p)
            }
            p.prepareToPlay()
            if !p.play() {
                call.reject("No sonó")
                return
            }
            var r = self.estado()
            r["duracion"] = p.duration
            // Para diagnosticar por dónde sale cada sonido (consola de Xcode o
            // devicectl --console).
            print("[AudioJuego] \(canal) \(String(format: "%.1f", p.duration))s → \(r["categoria"] ?? "") \(r["salidas"] ?? []) tv=\(self.enTV())")
            call.resolve(r)
        }
    }

    @objc func volumen(_ call: CAPPluginCall) {
        let canal = call.getString("canal") ?? "musica"
        let vol = Float(call.getDouble("volumen") ?? 1)
        DispatchQueue.main.async {
            (canal == "voz" ? self.voz : self.musica)?.setVolume(vol, fadeDuration: 0.25)
            call.resolve()
        }
    }

    @objc func parar(_ call: CAPPluginCall) {
        let canal = call.getString("canal") ?? "voz"
        DispatchQueue.main.async {
            if canal == "musica" {
                self.musica?.stop()
                self.musica = nil
            } else {
                self.voz?.delegate = nil
                self.voz?.stop()
                self.voz = nil
            }
            call.resolve()
        }
    }

    public func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        guard player === voz else { return }
        let ficha = fichaVoz
        voz = nil
        notifyListeners("fin", data: ["ficha": ficha])
    }

    public func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        audioPlayerDidFinishPlaying(player, successfully: false)
    }

    private func asegurar() {
        guard activo else { return }
        let s = AVAudioSession.sharedInstance()
        // Sin .mixWithOthers: el audio mezclable es «secundario» y iOS no lo
        // manda por AirPlay (queda en el parlante). La cámara no usa la
        // sesión de audio, así que no se corta.
        // Y como audio «largo» (.longFormAudio, igual que la música o la voz de
        // Clara en las demás actividades): al elegir la TV como salida, iOS
        // manda ahí solo el audio largo; el resto se queda en el teléfono.
        if s.category != .playback || !s.categoryOptions.isEmpty || s.mode != .default || s.routeSharingPolicy != .longFormAudio {
            try? s.setCategory(.playback, mode: .default, policy: .longFormAudio, options: [])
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
        let politica = s.routeSharingPolicy == .longFormAudio ? "largo" : "comun"
        return ["categoria": "\(s.category.rawValue)/\(politica)", "salidas": salidas]
    }
}
