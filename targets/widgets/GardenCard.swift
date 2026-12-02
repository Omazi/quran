import SwiftUI
import WidgetKit

/// The ground of the garden widgets: the sky of the hour and the garden in it, as the widget's
/// background (behind the system's margins). Where the system takes the background away (StandBy,
/// the tinted and clear appearances), the garden moves into the content, in the person's tint.
struct GardenCard<Content: View>: View {
    let look: SkyLook
    let picture: GardenPicture.Source
    let isBare: Bool
    /// Where the garden sits, as shares of the widget: its width, its leading edge and its top
    /// (mockup board.css, `.j-s`, `.j-m`, `.j-l`).
    let placement: (width: CGFloat, leading: CGFloat, top: CGFloat)
    let content: () -> Content

    init(
        look: SkyLook,
        picture: GardenPicture.Source,
        isBare: Bool,
        placement: (width: CGFloat, leading: CGFloat, top: CGFloat),
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.look = look
        self.picture = picture
        self.isBare = isBare
        self.placement = placement
        self.content = content
    }

    var body: some View {
        BackgroundShown { showsBackground in
            content()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background {
                    if !showsBackground { garden }
                }
                .widgetBackground {
                    ZStack {
                        look.gradient
                        garden
                    }
                }
        }
    }

    private var garden: some View {
        GeometryReader { proxy in
            GardenPicture(
                source: picture,
                night: look.night,
                width: proxy.size.width * placement.width,
                showsPlan: isBare
            )
            .padding(.leading, proxy.size.width * placement.leading)
            .padding(.top, proxy.size.height * placement.top)
        }
    }
}
