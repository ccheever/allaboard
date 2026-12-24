import CoreLocation
import ExactAppModules
import struct ExactModules.CallContext
import enum ExactModules.ModuleCallError

final class LocationModule: ExactModule {
  private let locator = Locator()

  func locate(context: CallContext, args: LocalLocation_LocateArgs) async throws -> Fix {
    let place = try await locator.locate()
    return Fix(lat: place.latitude, lon: place.longitude)
  }

  override func destroy() {
    locator.finish(.failure(CancellationError()))
  }
}

@MainActor
private final class Locator: NSObject, @preconcurrency CLLocationManagerDelegate {
  private let manager = CLLocationManager()
  private var waiting: [CheckedContinuation<CLLocationCoordinate2D, Error>] = []

  override init() {
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
  }

  func locate() async throws -> CLLocationCoordinate2D {
    try await withCheckedThrowingContinuation { continuation in
      waiting.append(continuation)
      if waiting.count == 1 { begin() }
    }
  }

  func finish(_ result: Result<CLLocationCoordinate2D, Error>) {
    let callers = waiting
    waiting = []
    for caller in callers { caller.resume(with: result) }
  }

  private func begin() {
    switch manager.authorizationStatus {
    case .notDetermined: manager.requestWhenInUseAuthorization()
    case .authorizedWhenInUse, .authorizedAlways: manager.requestLocation()
    default: finish(.failure(ModuleCallError.grantDenied(capability: "geolocation")))
    }
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    if !waiting.isEmpty && manager.authorizationStatus != .notDetermined { begin() }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    if let place = locations.last { finish(.success(place.coordinate)) }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    finish(.failure(error))
  }
}
