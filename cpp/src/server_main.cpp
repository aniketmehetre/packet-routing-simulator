#include <csignal>
#include <cstdlib>
#include <iostream>
#include <stdexcept>
#include <string>

#include "api/HttpServer.hpp"
#include "engine/engine.hpp"

namespace {

api::HttpServer* g_serverInstance = nullptr;

void handleShutdownSignal(int) {
    if (g_serverInstance != nullptr) {
        g_serverInstance->stop();
    }
}

bool parsePortValue(const std::string& raw, int& port) {
    if (raw.empty()) {
        return false;
    }
    std::size_t idx = 0;
    try {
        long val = std::stol(raw, &idx, 10);
        if (idx != raw.size() || val < 1 || val > 65535) {
            return false;
        }
        port = static_cast<int>(val);
        return true;
    } catch (const std::exception&) {
        return false;
    }
}

void printUsage(const char* prog) {
    std::cout << "Usage: " << prog << " [--port <1-65535>] [--host <addr>] "
              << "[--static-dir <dir>] [--saved-dir <dir>]\n";
}

}  // namespace

int main(int argc, char* argv[]) {
    std::string host = "0.0.0.0";
    int port = 8080;
    std::string staticDir = "frontend";
    std::string savedDir = "saved_networks";

    if (const char* envPort = std::getenv("PORT")) {
        int parsed = 0;
        if (!parsePortValue(envPort, parsed)) {
            std::cerr << "Error: Invalid PORT environment variable '" << envPort << "'\n";
            return 1;
        }
        port = parsed;
    }

    for (int i = 1; i < argc; ++i) {
        const std::string arg = argv[i];
        if (arg == "--help" || arg == "-h") {
            printUsage(argv[0]);
            return 0;
        } else if (arg == "--port" || arg == "-p") {
            if (i + 1 >= argc) {
                std::cerr << "Error: " << arg << " requires a port number\n";
                return 1;
            }
            if (!parsePortValue(argv[++i], port)) {
                std::cerr << "Error: Invalid port '" << argv[i] << "'\n";
                return 1;
            }
        } else if (arg == "--host") {
            if (i + 1 >= argc) {
                std::cerr << "Error: --host requires an address\n";
                return 1;
            }
            host = argv[++i];
        } else if (arg == "--static-dir") {
            if (i + 1 >= argc) {
                std::cerr << "Error: --static-dir requires a directory path\n";
                return 1;
            }
            staticDir = argv[++i];
        } else if (arg == "--saved-dir") {
            if (i + 1 >= argc) {
                std::cerr << "Error: --saved-dir requires a directory path\n";
                return 1;
            }
            savedDir = argv[++i];
        } else {
            std::cerr << "Error: Unknown argument '" << arg << "'\n";
            printUsage(argv[0]);
            return 1;
        }
    }

    engine::Network network(true);  // Initialize with 7-router sample topology
    engine::PacketSimulator simulator(engine::AlgorithmType::DIJKSTRA);

    api::HttpServer server(network, simulator, staticDir, savedDir);
    g_serverInstance = &server;
    std::signal(SIGINT, handleShutdownSignal);
    std::signal(SIGTERM, handleShutdownSignal);

    std::cout << "Packet Routing Simulator HTTP Server listening on http://" << host << ":"
              << port << "\n";
    std::cout << "Serving static frontend from: " << staticDir << "\n";
    std::cout << "Saved networks directory: " << savedDir << "\n";

    if (!server.listen(host, port)) {
        std::cerr << "Error: Failed to bind or listen on " << host << ":" << port << "\n";
        g_serverInstance = nullptr;
        return 1;
    }

    g_serverInstance = nullptr;
    return 0;
}
