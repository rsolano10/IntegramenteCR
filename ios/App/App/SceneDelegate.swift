import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // ViewController: el de Capacitor con el gesto de deslizar para volver.
        window?.rootViewController = ViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    // Mantener apretado el ícono → «¿Qué me toca hoy?»: la pantalla de Hoy
    // (la de la familia o la del participante, según la cuenta). Si la app
    // estaba cerrada, ya abre ahí; si estaba abierta, va a Hoy como un
    // enlace más (src/lib/nativo.ts, appUrlOpen).
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        guard shortcutItem.type == "hoy" else {
            completionHandler(false)
            return
        }
        let destino = HoyCompartido.leer()?.inicio ?? "integramente://app/login"
        if let url = URL(string: destino) {
            NotificationCenter.default.post(name: .capacitorOpenURL, object: ["url": url as NSURL, "options": [String: Any]()])
        }
        completionHandler(true)
    }
}
