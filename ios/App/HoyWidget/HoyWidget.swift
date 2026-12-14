import SwiftUI
import WidgetKit

// Widget «Hoy»: la próxima actividad del día sin anotar, con su hora y con
// quién, y cuántas quedan. Tocarlo abre la app en esa actividad. Los datos
// los deja la app (HoyCompartido); el widget cambia de día solo a la
// medianoche. Colores de la marca, letra del sistema (respeta el tamaño
// de letra del teléfono).

private let verdeProfundo = Color(red: 0x3F / 255, green: 0x6A / 255, blue: 0x70 / 255)
private let mostaza = Color(red: 0xF4 / 255, green: 0xD0 / 255, blue: 0x96 / 255)
private let tinta = Color(red: 0x1F / 255, green: 0x33 / 255, blue: 0x38 / 255)
private let tintaSuave = Color(red: 0x4A / 255, green: 0x5B / 255, blue: 0x5F / 255)
private let papel = Color(red: 0xF7 / 255, green: 0xF4 / 255, blue: 0xE9 / 255)

struct EntradaHoy: TimelineEntry {
    let date: Date
    let dia: DatosHoy.Dia?
    let inicio: URL?
}

struct ProveedorHoy: TimelineProvider {
    private static let ejemplo = DatosHoy.Dia(
        siguiente: .init(titulo: "Caminata en casa", horaTexto: "9:00 a.m.", persona: nil, enlace: "integramente://app/hoy"),
        pendientes: 2, total: 3, pie: "Quedan 2 para hoy.", frase: ""
    )

    func placeholder(in context: Context) -> EntradaHoy {
        EntradaHoy(date: Date(), dia: Self.ejemplo, inicio: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (EntradaHoy) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : entrada(Date()))
    }

    // Una entrada ahora y una a cada medianoche de la semana.
    func getTimeline(in context: Context, completion: @escaping (Timeline<EntradaHoy>) -> Void) {
        let calendario = Calendar.current
        var entradas = [entrada(Date())]
        var dia = calendario.startOfDay(for: Date())
        for _ in 0..<8 {
            guard let siguiente = calendario.date(byAdding: .day, value: 1, to: dia) else { break }
            dia = siguiente
            entradas.append(entrada(dia))
        }
        completion(Timeline(entries: entradas, policy: .atEnd))
    }

    private func entrada(_ fecha: Date) -> EntradaHoy {
        let datos = HoyCompartido.leer()
        return EntradaHoy(date: fecha, dia: HoyCompartido.dia(datos, fecha), inicio: datos.flatMap { URL(string: $0.inicio) })
    }
}

struct VistaHoy: View {
    @Environment(\.widgetFamily) private var familia
    let entrada: EntradaHoy

    private var enlace: URL? {
        entrada.dia?.siguiente.flatMap { URL(string: $0.enlace) } ?? entrada.inicio ?? URL(string: "integramente://app/login")
    }

    var body: some View {
        contenido
            .widgetURL(enlace)
            .fondoWidget(papel)
    }

    @ViewBuilder private var contenido: some View {
        if esBloqueo {
            bloqueo
        } else {
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    RoundedRectangle(cornerRadius: 2).fill(mostaza).frame(width: 14, height: 4)
                    Text(verbatim: "HOY").font(.caption.weight(.bold)).tracking(1).foregroundColor(verdeProfundo)
                }
                .padding(.bottom, 2)
                if let dia = entrada.dia, let s = dia.siguiente {
                    if let hora = s.horaTexto {
                        Text(verbatim: hora).font(.subheadline.weight(.semibold)).foregroundColor(verdeProfundo)
                    }
                    Text(verbatim: s.titulo).font(.headline).foregroundColor(tinta).lineLimit(familia == .systemSmall ? 3 : 2)
                    if let persona = s.persona {
                        Text(verbatim: "Con \(persona)").font(.subheadline).foregroundColor(tintaSuave).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    Text(verbatim: dia.pie).font(.footnote).foregroundColor(tintaSuave).lineLimit(2)
                } else {
                    Spacer(minLength: 0)
                    Text(verbatim: entrada.dia?.pie ?? "Abrí la app para ver tus actividades.")
                        .font(.headline).foregroundColor(tinta).lineLimit(3)
                    Spacer(minLength: 0)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    private var esBloqueo: Bool {
        if #available(iOSApplicationExtension 16.0, *) { return familia == .accessoryRectangular }
        return false
    }

    // Pantalla bloqueada: dos renglones, sin colores (los pone el sistema).
    private var bloqueo: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let s = entrada.dia?.siguiente {
                Text(verbatim: s.horaTexto.map { "Hoy · \($0)" } ?? "Hoy").font(.caption.weight(.semibold))
                Text(verbatim: s.titulo).font(.headline).lineLimit(2)
            } else {
                Text(verbatim: "Hoy").font(.caption.weight(.semibold))
                Text(verbatim: entrada.dia?.pie ?? "Abrí la app.").font(.body).lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private extension View {
    @ViewBuilder func fondoWidget(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { color }
        } else {
            padding().background(color)
        }
    }
}

struct HoyWidget: Widget {
    private var familias: [WidgetFamily] {
        if #available(iOSApplicationExtension 16.0, *) {
            return [.systemSmall, .systemMedium, .accessoryRectangular]
        }
        return [.systemSmall, .systemMedium]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Hoy", provider: ProveedorHoy()) { entrada in
            VistaHoy(entrada: entrada)
        }
        .configurationDisplayName("Hoy")
        .description("La próxima actividad del día. Tocala para abrirla.")
        .supportedFamilies(familias)
    }
}

@main
struct HoyWidgetBundle: WidgetBundle {
    var body: some Widget {
        HoyWidget()
    }
}
