import Foundation

enum APIClientError: LocalizedError {
    case invalidResponse
    case server(statusCode: Int, message: String)
    case decoding(Error)

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            "Không nhận được phản hồi hợp lệ từ máy chủ."
        case let .server(_, message):
            message
        case let .decoding(error):
            "Không đọc được dữ liệu máy chủ: \(error.localizedDescription)"
        }
    }

    var isUnauthorized: Bool {
        if case let .server(statusCode, _) = self { return statusCode == 401 || statusCode == 403 }
        return false
    }
}

private struct APIErrorBody: Decodable {
    let detail: String?
}

struct APIClient {
    static let productionBaseURL = URL(string: "https://robin1209-portfolio.onrender.com")!

    let baseURL: URL
    var token: String?

    init(baseURL: URL = productionBaseURL, token: String? = nil) {
        self.baseURL = baseURL
        self.token = token
    }

    func request<Response: Decodable, Body: Encodable>(
        _ path: String,
        method: String = "GET",
        body: Body?
    ) async throws -> Response {
        let data = try await send(path, method: method, body: body)
        do {
            return try decoder.decode(Response.self, from: data)
        } catch {
            throw APIClientError.decoding(error)
        }
    }

    func request<Response: Decodable>(
        _ path: String,
        method: String = "GET"
    ) async throws -> Response {
        let data = try await send(path, method: method, body: Optional<String>.none)
        do {
            return try decoder.decode(Response.self, from: data)
        } catch {
            throw APIClientError.decoding(error)
        }
    }

    func requestNoContent(_ path: String, method: String) async throws {
        _ = try await send(path, method: method, body: Optional<String>.none)
    }

    private func send<Body: Encodable>(_ path: String, method: String, body: Body?) async throws -> Data {
        guard let url = URL(string: path, relativeTo: baseURL) else { throw APIClientError.invalidResponse }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.timeoutInterval = 30
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.httpBody = try encoder.encode(body)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIClientError.invalidResponse }
        guard (200..<300).contains(http.statusCode) else {
            let message = (try? decoder.decode(APIErrorBody.self, from: data).detail)
                ?? HTTPURLResponse.localizedString(forStatusCode: http.statusCode)
            throw APIClientError.server(statusCode: http.statusCode, message: message)
        }
        return data
    }

    private var encoder: JSONEncoder {
        let encoder = JSONEncoder()
        encoder.keyEncodingStrategy = .convertToSnakeCase
        return encoder
    }

    private var decoder: JSONDecoder {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return decoder
    }
}
