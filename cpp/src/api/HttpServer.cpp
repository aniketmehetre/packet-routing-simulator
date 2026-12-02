#include "api/HttpServer.hpp"

#include <algorithm>
#include <cctype>
#include <filesystem>
#include <iostream>
#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

#include "api/JsonCodec.hpp"
#include "httplib.h"
#include "json.hpp"

namespace api {

namespace fs = std::filesystem;
using nlohmann::json;

namespace {

void sendJson(httplib::Response& res, int status, const json& body) {
    res.status = status;
    res.set_content(body.dump(), "application/json; charset=utf-8");
}

void sendError(httplib::Response& res, int status, const std::string& message) {
    sendJson(res, status, json{{"error", message}});
}

bool isWhitespaceOnly(const std::string& s) {
    return std::all_of(s.begin(), s.end(), [](unsigned char ch) {
        return std::isspace(ch) != 0;
    });
}

bool parseJsonBody(const httplib::Request& req, json& out, std::string& err) {
    try {
        out = json::parse(req.body);
    } catch (const json::parse_error& e) {
        err = std::string("Malformed JSON body: ") + e.what();
        return false;
    }
    if (!out.is_object()) {
        err = "Request body must be a JSON object";
        return false;
    }
    return true;
}

std::optional<int> parseStrictInt(const std::string& raw) {
    if (raw.empty()) {
        return std::nullopt;
    }
    std::size_t idx = 0;
    try {
        long val = std::stol(raw, &idx, 10);
        if (idx != raw.size()) {
            return std::nullopt;
        }
        if (val < -2147483648LL || val > 2147483647LL) {
            return std::nullopt;
        }
        return static_cast<int>(val);
    } catch (const std::exception&) {
        return std::nullopt;
    }
}

bool getRequiredInt(const json& obj, const char* key, int& out, std::string& err) {
    if (!obj.contains(key)) {
        err = std::string("Missing required integer field: ") + key;
        return false;
    }
    const auto& val = obj.at(key);
    if (!val.is_number_integer()) {
        err = std::string("Field '") + key + "' must be an integer";
        return false;
    }
    out = val.get<int>();
    return true;
}

bool getOptionalInt(const json& obj,
                    const char* key,
                    std::optional<int>& out,
                    std::string& err) {
    if (!obj.contains(key) || obj.at(key).is_null()) {
        out = std::nullopt;
        return true;
    }
    const auto& val = obj.at(key);
    if (!val.is_number_integer()) {
        err = std::string("Field '") + key + "' must be an integer";
        return false;
    }
    out = val.get<int>();
    return true;
}

bool getOptionalBool(const json& obj,
                     const char* key,
                     std::optional<bool>& out,
                     std::string& err) {
    if (!obj.contains(key) || obj.at(key).is_null()) {
        out = std::nullopt;
        return true;
    }
    const auto& val = obj.at(key);
    if (!val.is_boolean()) {
        err = std::string("Field '") + key + "' must be a boolean";
        return false;
    }
    out = val.get<bool>();
    return true;
}

bool getOptionalDouble(const json& obj,
                       const char* key,
                       std::optional<double>& out,
                       std::string& err) {
    if (!obj.contains(key) || obj.at(key).is_null()) {
        out = std::nullopt;
        return true;
    }
    const auto& val = obj.at(key);
    if (!val.is_number()) {
        err = std::string("Field '") + key + "' must be a number";
        return false;
    }
    out = val.get<double>();
    return true;
}

bool getOptionalString(const json& obj,
                       const char* key,
                       std::optional<std::string>& out,
                       std::string& err) {
    if (!obj.contains(key) || obj.at(key).is_null()) {
        out = std::nullopt;
        return true;
    }
    const auto& val = obj.at(key);
    if (!val.is_string()) {
        err = std::string("Field '") + key + "' must be a string";
        return false;
    }
    out = val.get<std::string>();
    return true;
}

bool parseOptionalAlgorithmField(const json& obj,
                                 std::optional<engine::AlgorithmType>& out,
                                 std::string& err) {
    std::optional<std::string> raw;
    if (!getOptionalString(obj, "algorithm", raw, err)) {
        return false;
    }
    if (!raw.has_value() || isWhitespaceOnly(*raw)) {
        out = std::nullopt;
        return true;
    }
    auto parsed = engine::parseAlgorithmType(*raw);
    if (!parsed.has_value()) {
        err = "Invalid algorithm '" + *raw + "'. Expected 'dijkstra' or 'distance_vector'";
        return false;
    }
    out = parsed;
    return true;
}

bool sanitizeNetFilename(const std::string& raw, std::string& safeName, std::string& err) {
    if (raw.empty() || isWhitespaceOnly(raw)) {
        err = "Filename must not be empty";
        return false;
    }
    if (raw.find("..") != std::string::npos || raw.find('/') != std::string::npos ||
        raw.find('\\') != std::string::npos || raw.front() == '.') {
        err = "Invalid filename: path separators and hidden/relative segments are not allowed";
        return false;
    }
    for (unsigned char ch : raw) {
        if (!(std::isalnum(ch) || ch == '_' || ch == '-' || ch == '.')) {
            err = "Invalid filename character; use only letters, digits, '_', '-', and '.'";
            return false;
        }
    }
    safeName = raw;
    const std::string ext = ".net";
    if (safeName.size() < ext.size() ||
        safeName.compare(safeName.size() - ext.size(), ext.size(), ext) != 0) {
        safeName += ext;
    }
    return true;
}

}  // namespace

HttpServer::HttpServer(engine::Network& network,
                       engine::PacketSimulator& simulator,
                       std::string staticDir,
                       std::string savedDir)
    : network_(network),
      simulator_(simulator),
      staticDir_(std::move(staticDir)),
      savedDir_(std::move(savedDir)),
      server_(std::make_unique<httplib::Server>()) {
    registerRoutes();
}

HttpServer::~HttpServer() {
    stop();
}

void HttpServer::registerRoutes() {
    auto& svr = *server_;

    // CORS headers on every response
    svr.set_post_routing_handler([](const httplib::Request&, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods",
                       "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    });

    // CORS preflight handler
    svr.Options("/.*", [](const httplib::Request&, httplib::Response& res) {
        res.status = 204;
    });

    // Explicit MIME types for static frontend assets
    svr.set_file_extension_and_mimetype_mapping("html", "text/html; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("htm", "text/html; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("css", "text/css; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("js", "application/javascript; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("mjs", "application/javascript; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("json", "application/json; charset=utf-8");
    svr.set_file_extension_and_mimetype_mapping("svg", "image/svg+xml");
    svr.set_file_extension_and_mimetype_mapping("png", "image/png");
    svr.set_file_extension_and_mimetype_mapping("ico", "image/x-icon");

    // 1. Health check
    svr.Get("/api/health", [](const httplib::Request&, httplib::Response& res) {
        sendJson(res, 200, json{{"ok", true}});
    });

    // 2. Full network state
    svr.Get("/api/network", [this](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(mutex_);
        sendJson(res, 200, JsonCodec::toJson(network_, simulator_));
    });

    // 3. Create router
    svr.Post("/api/network/routers",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::optional<std::string> name;
                 std::optional<std::string> ipAddress;
                 std::optional<bool> active;
                 std::optional<double> x;
                 std::optional<double> y;

                 if (!getOptionalString(body, "name", name, err) ||
                     !getOptionalString(body, "ipAddress", ipAddress, err) ||
                     !getOptionalBool(body, "active", active, err) ||
                     !getOptionalDouble(body, "x", x, err) ||
                     !getOptionalDouble(body, "y", y, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 if (!name.has_value() || isWhitespaceOnly(*name)) {
                     sendError(res, 400, "Missing required string field: name");
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 auto result = network_.addRouter(*name,
                                                  ipAddress.value_or(""),
                                                  active.value_or(true),
                                                  x.value_or(0.0),
                                                  y.value_or(0.0));
                 if (!result.ok) {
                     sendError(res, 400, result.error);
                     return;
                 }

                 const engine::Node* created = network_.findRouter(result.entityId);
                 if (!created) {
                     sendError(res, 500, "Router created but could not be retrieved");
                     return;
                 }
                 sendJson(res, 201, json{{"router", JsonCodec::toJson(*created)}});
             });

    // 4. Update router
    svr.Patch("/api/network/routers/:id",
              [this](const httplib::Request& req, httplib::Response& res) {
                  auto id = parseStrictInt(req.path_params.at("id"));
                  if (!id.has_value()) {
                      sendError(res, 400, "Invalid router ID");
                      return;
                  }

                  json body;
                  std::string err;
                  if (!parseJsonBody(req, body, err)) {
                      sendError(res, 400, err);
                      return;
                  }

                  std::optional<std::string> name;
                  std::optional<std::string> ipAddress;
                  std::optional<bool> active;
                  std::optional<double> x;
                  std::optional<double> y;

                  if (!getOptionalString(body, "name", name, err) ||
                      !getOptionalString(body, "ipAddress", ipAddress, err) ||
                      !getOptionalBool(body, "active", active, err) ||
                      !getOptionalDouble(body, "x", x, err) ||
                      !getOptionalDouble(body, "y", y, err)) {
                      sendError(res, 400, err);
                      return;
                  }

                  std::lock_guard<std::mutex> lock(mutex_);
                  if (!network_.hasRouter(*id)) {
                      sendError(res, 404, "Router not found");
                      return;
                  }

                  auto result = network_.updateRouter(*id, name, ipAddress, active, x, y);
                  if (!result.ok) {
                      sendError(res, 400, result.error);
                      return;
                  }

                  const engine::Node* updated = network_.findRouter(*id);
                  sendJson(res, 200, json{{"router", JsonCodec::toJson(*updated)}});
              });

    // 5. Delete router
    svr.Delete("/api/network/routers/:id",
               [this](const httplib::Request& req, httplib::Response& res) {
                   auto id = parseStrictInt(req.path_params.at("id"));
                   if (!id.has_value()) {
                       sendError(res, 400, "Invalid router ID");
                       return;
                   }

                   std::lock_guard<std::mutex> lock(mutex_);
                   if (!network_.hasRouter(*id)) {
                       sendError(res, 404, "Router not found");
                       return;
                   }

                   auto result = network_.removeRouter(*id);
                   if (!result.ok) {
                       sendError(res, 400, result.error);
                       return;
                   }

                   sendJson(res, 200, json{{"ok", true}});
               });

    // 6. Create link
    svr.Post("/api/network/links",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 int fromId = -1;
                 int toId = -1;
                 int cost = 0;
                 std::optional<bool> bidirectional;
                 std::optional<bool> active;

                 if (!getRequiredInt(body, "fromId", fromId, err) ||
                     !getRequiredInt(body, "toId", toId, err) ||
                     !getRequiredInt(body, "cost", cost, err) ||
                     !getOptionalBool(body, "bidirectional", bidirectional, err) ||
                     !getOptionalBool(body, "active", active, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 auto result = network_.addLink(fromId,
                                                toId,
                                                cost,
                                                bidirectional.value_or(true),
                                                active.value_or(true));
                 if (!result.ok) {
                     sendError(res, 400, result.error);
                     return;
                 }

                 const engine::Edge* created = network_.findLink(result.entityId);
                 if (!created) {
                     sendError(res, 500, "Link created but could not be retrieved");
                     return;
                 }
                 sendJson(res, 201, json{{"link", JsonCodec::toJson(*created)}});
             });

    // 7. Update link
    svr.Patch("/api/network/links/:id",
              [this](const httplib::Request& req, httplib::Response& res) {
                  auto id = parseStrictInt(req.path_params.at("id"));
                  if (!id.has_value()) {
                      sendError(res, 400, "Invalid link ID");
                      return;
                  }

                  json body;
                  std::string err;
                  if (!parseJsonBody(req, body, err)) {
                      sendError(res, 400, err);
                      return;
                  }

                  std::optional<int> cost;
                  std::optional<bool> active;
                  std::optional<bool> bidirectional;

                  if (!getOptionalInt(body, "cost", cost, err) ||
                      !getOptionalBool(body, "active", active, err) ||
                      !getOptionalBool(body, "bidirectional", bidirectional, err)) {
                      sendError(res, 400, err);
                      return;
                  }

                  std::lock_guard<std::mutex> lock(mutex_);
                  if (!network_.hasLink(*id)) {
                      sendError(res, 404, "Link not found");
                      return;
                  }

                  auto result = network_.editLink(*id, cost, active, bidirectional);
                  if (!result.ok) {
                      sendError(res, 400, result.error);
                      return;
                  }

                  const engine::Edge* updated = network_.findLink(*id);
                  sendJson(res, 200, json{{"link", JsonCodec::toJson(*updated)}});
              });

    // 8. Delete link
    svr.Delete("/api/network/links/:id",
               [this](const httplib::Request& req, httplib::Response& res) {
                   auto id = parseStrictInt(req.path_params.at("id"));
                   if (!id.has_value()) {
                       sendError(res, 400, "Invalid link ID");
                       return;
                   }

                   std::lock_guard<std::mutex> lock(mutex_);
                   if (!network_.hasLink(*id)) {
                       sendError(res, 404, "Link not found");
                       return;
                   }

                   auto result = network_.removeLink(*id);
                   if (!result.ok) {
                       sendError(res, 400, result.error);
                       return;
                   }

                   sendJson(res, 200, json{{"ok", true}});
               });

    // 9. Reset topology preset
    svr.Post("/api/network/reset",
             [this](const httplib::Request& req, httplib::Response& res) {
                 std::string preset = "sample7";
                 if (!isWhitespaceOnly(req.body)) {
                     json body;
                     std::string err;
                     if (!parseJsonBody(req, body, err)) {
                         sendError(res, 400, err);
                         return;
                     }
                     std::optional<std::string> presetOpt;
                     if (!getOptionalString(body, "preset", presetOpt, err)) {
                         sendError(res, 400, err);
                         return;
                     }
                     if (presetOpt.has_value() && !isWhitespaceOnly(*presetOpt)) {
                         preset = *presetOpt;
                     }
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 if (preset == "sample7") {
                     network_.resetToSampleTopology();
                 } else if (preset == "sample3") {
                     network_.loadPreset3Router();
                 } else if (preset == "empty") {
                     network_.clear();
                 } else {
                     sendError(res,
                               400,
                               "Unknown preset '" + preset +
                                   "'. Expected 'sample7', 'sample3', or 'empty'");
                     return;
                 }

                 sendJson(res, 200, JsonCodec::toJson(network_, simulator_));
             });

    // 10. Export network config
    svr.Get("/api/network/export",
            [this](const httplib::Request&, httplib::Response& res) {
                std::lock_guard<std::mutex> lock(mutex_);
                sendJson(res,
                         200,
                         json{{"format", "packet-sim-v1"},
                              {"content", network_.saveToConfigString()}});
            });

    // 11. Import network config
    svr.Post("/api/network/import",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::optional<std::string> content;
                 if (!getOptionalString(body, "content", content, err)) {
                     sendError(res, 400, err);
                     return;
                 }
                 if (!content.has_value() || isWhitespaceOnly(*content)) {
                     sendError(res, 400, "Missing required string field: content");
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 auto result = network_.loadFromConfigString(*content);
                 if (!result.ok) {
                     sendError(res, 400, result.error);
                     return;
                 }

                 sendJson(res, 200, JsonCodec::toJson(network_, simulator_));
             });

    // 12. List saved .net files
    svr.Get("/api/network/files",
            [this](const httplib::Request&, httplib::Response& res) {
                std::lock_guard<std::mutex> lock(mutex_);
                std::vector<std::string> files;
                std::error_code ec;
                if (fs::exists(savedDir_, ec) && fs::is_directory(savedDir_, ec)) {
                    for (const auto& entry : fs::directory_iterator(savedDir_, ec)) {
                        if (ec) {
                            break;
                        }
                        if (entry.is_regular_file(ec) &&
                            entry.path().extension() == ".net") {
                            files.push_back(entry.path().filename().string());
                        }
                    }
                }
                std::sort(files.begin(), files.end());
                sendJson(res, 200, json{{"files", files}});
            });

    // 13. Save named .net file
    svr.Post("/api/network/files/save",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::optional<std::string> rawFilename;
                 if (!getOptionalString(body, "filename", rawFilename, err)) {
                     sendError(res, 400, err);
                     return;
                 }
                 if (!rawFilename.has_value()) {
                     sendError(res, 400, "Missing required string field: filename");
                     return;
                 }

                 std::string safeName;
                 if (!sanitizeNetFilename(*rawFilename, safeName, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 std::error_code ec;
                 fs::create_directories(savedDir_, ec);
                 if (ec) {
                     sendError(res, 500, "Failed to prepare saved_networks directory");
                     return;
                 }

                 const fs::path targetPath = fs::path(savedDir_) / safeName;
                 auto result = network_.saveToFile(targetPath.string());
                 if (!result.ok) {
                     sendError(res, 500, result.error);
                     return;
                 }

                 sendJson(res, 200, json{{"ok", true}, {"filename", safeName}});
             });

    // 14. Load named .net file
    svr.Post("/api/network/files/load",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::optional<std::string> rawFilename;
                 if (!getOptionalString(body, "filename", rawFilename, err)) {
                     sendError(res, 400, err);
                     return;
                 }
                 if (!rawFilename.has_value()) {
                     sendError(res, 400, "Missing required string field: filename");
                     return;
                 }

                 std::string safeName;
                 if (!sanitizeNetFilename(*rawFilename, safeName, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 const fs::path targetPath = fs::path(savedDir_) / safeName;

                 std::lock_guard<std::mutex> lock(mutex_);
                 std::error_code ec;
                 if (!fs::exists(targetPath, ec) || !fs::is_regular_file(targetPath, ec)) {
                     sendError(res, 404, "Saved network file not found: " + safeName);
                     return;
                 }

                 auto result = network_.loadFromFile(targetPath.string());
                 if (!result.ok) {
                     sendError(res, 400, result.error);
                     return;
                 }

                 sendJson(res, 200, JsonCodec::toJson(network_, simulator_));
             });

    // 15. Switch default routing algorithm
    svr.Put("/api/algorithm",
            [this](const httplib::Request& req, httplib::Response& res) {
                json body;
                std::string err;
                if (!parseJsonBody(req, body, err)) {
                    sendError(res, 400, err);
                    return;
                }

                std::optional<std::string> rawAlgo;
                if (!getOptionalString(body, "algorithm", rawAlgo, err)) {
                    sendError(res, 400, err);
                    return;
                }
                if (!rawAlgo.has_value()) {
                    sendError(res, 400, "Missing required string field: algorithm");
                    return;
                }

                auto parsed = engine::parseAlgorithmType(*rawAlgo);
                if (!parsed.has_value()) {
                    sendError(res,
                              400,
                              "Invalid algorithm '" + *rawAlgo +
                                  "'. Expected 'dijkstra' or 'distance_vector'");
                    return;
                }

                std::lock_guard<std::mutex> lock(mutex_);
                simulator_.setDefaultAlgorithm(*parsed);
                sendJson(
                    res,
                    200,
                    json{{"defaultAlgorithm",
                          engine::algorithmToString(simulator_.getDefaultAlgorithm())}});
            });

    // 16. Calculate & trace shortest path
    svr.Post("/api/route",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 int sourceId = -1;
                 int targetId = -1;
                 std::optional<engine::AlgorithmType> algoOpt;
                 if (!getRequiredInt(body, "sourceId", sourceId, err) ||
                     !getRequiredInt(body, "targetId", targetId, err) ||
                     !parseOptionalAlgorithmField(body, algoOpt, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 if (!network_.hasRouter(sourceId)) {
                     sendError(res, 400, "Source router not found");
                     return;
                 }
                 if (!network_.hasRouter(targetId)) {
                     sendError(res, 400, "Target router not found");
                     return;
                 }

                 auto result = simulator_.computeRoute(network_, sourceId, targetId, algoOpt);
                 auto table = simulator_.getForwardingTable(network_, sourceId, algoOpt);
                 sendJson(res, 200, JsonCodec::toJson(result, table));
             });

    // 17. Forwarding tables (single router or all routers)
    svr.Get("/api/tables",
            [this](const httplib::Request& req, httplib::Response& res) {
                std::optional<int> routerIdOpt;
                if (req.has_param("routerId")) {
                    const std::string rawId = req.get_param_value("routerId");
                    if (!isWhitespaceOnly(rawId)) {
                        routerIdOpt = parseStrictInt(rawId);
                        if (!routerIdOpt.has_value()) {
                            sendError(res, 400, "Invalid routerId query parameter");
                            return;
                        }
                    }
                }

                std::optional<engine::AlgorithmType> algoOpt;
                if (req.has_param("algorithm")) {
                    const std::string rawAlgo = req.get_param_value("algorithm");
                    if (!isWhitespaceOnly(rawAlgo)) {
                        algoOpt = engine::parseAlgorithmType(rawAlgo);
                        if (!algoOpt.has_value()) {
                            sendError(res,
                                      400,
                                      "Invalid algorithm query parameter '" + rawAlgo + "'");
                            return;
                        }
                    }
                }

                std::lock_guard<std::mutex> lock(mutex_);
                const engine::AlgorithmType usedAlgo =
                    algoOpt.value_or(simulator_.getDefaultAlgorithm());

                json tablesJson = json::array();
                if (routerIdOpt.has_value()) {
                    if (!network_.hasRouter(*routerIdOpt)) {
                        sendError(res, 404, "Router not found");
                        return;
                    }
                    tablesJson.push_back(JsonCodec::toJson(
                        simulator_.getForwardingTable(network_, *routerIdOpt, algoOpt)));
                } else {
                    auto allTables = simulator_.getAllForwardingTables(network_, algoOpt);
                    for (const auto& table : allTables) {
                        tablesJson.push_back(JsonCodec::toJson(table));
                    }
                }

                sendJson(res,
                         200,
                         json{{"algorithm", engine::algorithmToString(usedAlgo)},
                              {"tables", std::move(tablesJson)}});
            });

    // 18. Compare Dijkstra vs Distance Vector
    svr.Post("/api/compare",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 int sourceId = -1;
                 int targetId = -1;
                 if (!getRequiredInt(body, "sourceId", sourceId, err) ||
                     !getRequiredInt(body, "targetId", targetId, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 if (!network_.hasRouter(sourceId)) {
                     sendError(res, 400, "Source router not found");
                     return;
                 }
                 if (!network_.hasRouter(targetId)) {
                     sendError(res, 400, "Target router not found");
                     return;
                 }

                 auto cmp = simulator_.compareAlgorithms(network_, sourceId, targetId);
                 sendJson(res, 200, JsonCodec::toJson(cmp));
             });

    // 19. Simulate packet send
    svr.Post("/api/packets/send",
             [this](const httplib::Request& req, httplib::Response& res) {
                 json body;
                 std::string err;
                 if (!parseJsonBody(req, body, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 int sourceId = -1;
                 int targetId = -1;
                 std::optional<engine::AlgorithmType> algoOpt;
                 if (!getRequiredInt(body, "sourceId", sourceId, err) ||
                     !getRequiredInt(body, "targetId", targetId, err) ||
                     !parseOptionalAlgorithmField(body, algoOpt, err)) {
                     sendError(res, 400, err);
                     return;
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 if (!network_.hasRouter(sourceId)) {
                     sendError(res, 400, "Source router not found");
                     return;
                 }
                 if (!network_.hasRouter(targetId)) {
                     sendError(res, 400, "Target router not found");
                     return;
                 }

                 auto rec = simulator_.sendPacket(network_, sourceId, targetId, algoOpt);
                 sendJson(res, 200, json{{"packet", JsonCodec::toJson(rec)}});
             });

    // 20. Packet history and stats
    svr.Get("/api/packets",
            [this](const httplib::Request&, httplib::Response& res) {
                std::lock_guard<std::mutex> lock(mutex_);
                json packets = json::array();
                for (const auto& rec : simulator_.getHistory()) {
                    packets.push_back(JsonCodec::toJson(rec));
                }
                sendJson(res,
                         200,
                         json{{"packets", std::move(packets)},
                              {"stats", JsonCodec::toJson(simulator_.getStats())}});
            });

    // 21. Retry previously recorded packet
    svr.Post("/api/packets/:id/retry",
             [this](const httplib::Request& req, httplib::Response& res) {
                 const std::string packetId = req.path_params.at("id");
                 if (isWhitespaceOnly(packetId)) {
                     sendError(res, 400, "Invalid packet ID");
                     return;
                 }

                 std::optional<engine::AlgorithmType> algoOpt;
                 if (!isWhitespaceOnly(req.body)) {
                     json body;
                     std::string err;
                     if (!parseJsonBody(req, body, err) ||
                         !parseOptionalAlgorithmField(body, algoOpt, err)) {
                         sendError(res, 400, err);
                         return;
                     }
                 }

                 std::lock_guard<std::mutex> lock(mutex_);
                 auto rec = simulator_.retryPacket(network_, packetId, algoOpt);
                 if (!rec.found) {
                     sendError(res, 404, "Packet not found: " + packetId);
                     return;
                 }
                 sendJson(res, 200, json{{"packet", JsonCodec::toJson(rec)}});
             });

    // 22. OOP & Viva reference metadata
    svr.Get("/api/oop-reference",
            [](const httplib::Request&, httplib::Response& res) {
                sendJson(res, 200, JsonCodec::toJson(engine::OopReference::getReferenceData()));
            });

    // Static frontend mount (serves index.html at /)
    if (!svr.set_mount_point("/", staticDir_)) {
        std::cerr << "Warning: Could not mount static frontend directory '" << staticDir_
                  << "' (directory missing or unreadable).\n";
    }

    // Ensure unknown /api/* routes return JSON errors instead of empty/HTML 404
    svr.set_error_handler([](const httplib::Request& req, httplib::Response& res) {
        if (req.path.rfind("/api/", 0) == 0 && res.body.empty()) {
            sendError(res, res.status > 0 ? res.status : 404, "API endpoint not found");
        }
    });
}

bool HttpServer::listen(const std::string& host, int port) {
    return server_->listen(host, port);
}

void HttpServer::stop() {
    if (server_) {
        server_->stop();
    }
}

}  // namespace api
