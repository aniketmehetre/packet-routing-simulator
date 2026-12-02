#ifndef PACKET_SIM_API_HTTP_SERVER_HPP
#define PACKET_SIM_API_HTTP_SERVER_HPP

#include <memory>
#include <mutex>
#include <string>

#include "engine/engine.hpp"

namespace httplib {
class Server;
}

namespace api {

/**
 * @brief Thread-safe HTTP/1.1 REST API and static frontend server wrapping
 * the C++17 routing engine.
 */
class HttpServer {
public:
    HttpServer(engine::Network& network,
               engine::PacketSimulator& simulator,
               std::string staticDir = "frontend",
               std::string savedDir = "saved_networks");
    ~HttpServer();

    HttpServer(const HttpServer&) = delete;
    HttpServer& operator=(const HttpServer&) = delete;

    /**
     * @brief Starts listening on host:port (blocks until stop() is called).
     * @return true if the server bound and ran cleanly, false on bind/listen failure.
     */
    bool listen(const std::string& host, int port);

    /**
     * @brief Signals the running HTTP server to stop listening.
     */
    void stop();

private:
    engine::Network& network_;
    engine::PacketSimulator& simulator_;
    std::mutex mutex_;
    std::string staticDir_;
    std::string savedDir_;
    std::unique_ptr<httplib::Server> server_;

    void registerRoutes();
};

}  // namespace api

#endif  // PACKET_SIM_API_HTTP_SERVER_HPP
