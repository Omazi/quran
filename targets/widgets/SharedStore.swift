import CoreImage
import Foundation
import ImageIO
import SwiftUI

/// Reads what the app left in the App Group: the snapshot and the garden's pictures.
enum SharedStore {
    private static var folder: URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: Shared.appGroup)?
            .appendingPathComponent(Shared.folder, isDirectory: true)
    }

    /// The snapshot, or nil before the app has written one (or when it is of another version).
    static func snapshot() -> Snapshot? {
        guard
            let url = folder?.appendingPathComponent(Shared.snapshotFile),
            let data = try? Data(contentsOf: url),
            let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data),
            snapshot.schema == Shared.snapshotSchema
        else { return nil }
        return snapshot
    }

    /// A picture of the garden, decoded at no more pixels than it is shown at (memory: one image
    /// per widget, never larger than the widget, recommandation.md section 5).
    static func image(file: String, maxPixels: CGFloat) -> CGImage? {
        guard let url = folder?
            .appendingPathComponent(Shared.pictureFolder, isDirectory: true)
            .appendingPathComponent(file)
        else { return nil }
        return downsampled(url: url, maxPixels: maxPixels)
    }

    static func downsampled(url: URL, maxPixels: CGFloat) -> CGImage? {
        let sourceOptions: [CFString: Any] = [kCGImageSourceShouldCache: false]
        guard let source = CGImageSourceCreateWithURL(url as CFURL, sourceOptions as CFDictionary) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: max(1, maxPixels),
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }
}

/// The garden at night: the mockup's colour matrix (index.html, filter `nightf`), mixed with the
/// picture as far as the sky is night. The app's scene darkens its garden the same way.
enum NightLight {
    private static let context = CIContext(options: [.cacheIntermediates: false])

    /// Rows of the mockup's matrix: red, green, blue, and the bias of each.
    private static let red = (0.24, 0.11, 0.04, 0.0)
    private static let green = (0.08, 0.31, 0.10, 0.02)
    private static let blue = (0.11, 0.24, 0.50, 0.07)

    static func apply(_ image: CGImage, night: Double) -> CGImage {
        guard night > 0.01, let filter = CIFilter(name: "CIColorMatrix") else { return image }
        let n = min(1, max(0, night))
        let mix = { (identity: Double, value: Double) in CGFloat(identity + (value - identity) * n) }
        filter.setValue(CIImage(cgImage: image), forKey: kCIInputImageKey)
        filter.setValue(CIVector(x: mix(1, red.0), y: mix(0, red.1), z: mix(0, red.2), w: 0), forKey: "inputRVector")
        filter.setValue(CIVector(x: mix(0, green.0), y: mix(1, green.1), z: mix(0, green.2), w: 0), forKey: "inputGVector")
        filter.setValue(CIVector(x: mix(0, blue.0), y: mix(0, blue.1), z: mix(1, blue.2), w: 0), forKey: "inputBVector")
        filter.setValue(CIVector(x: 0, y: 0, z: 0, w: 1), forKey: "inputAVector")
        filter.setValue(CIVector(x: mix(0, red.3), y: mix(0, green.3), z: mix(0, blue.3), w: 0), forKey: "inputBiasVector")
        guard let output = filter.outputImage,
              let result = context.createCGImage(output, from: output.extent)
        else { return image }
        return result
    }
}
