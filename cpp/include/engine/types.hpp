#ifndef PACKET_SIM_ENGINE_TYPES_HPP
#define PACKET_SIM_ENGINE_TYPES_HPP

#include <algorithm>
#include <cctype>
#include <optional>
#include <string>
#include <vector>

namespace engine {

/**
 * @brief Supported routing algorithm strategies.
 */
enum class AlgorithmType {
    DIJKSTRA,
    DISTANCE_VECTOR
};

inline std::string algorithmToString(AlgorithmType algo) {
    return algo == AlgorithmType::DIJKSTRA ? "dijkstra" : "distance_vector";
}

inline std::string algorithmDisplayName(AlgorithmType algo) {
    return algo == AlgorithmType::DIJKSTRA ? "Dijkstra (Link-State)"
                                           : "Distance Vector (Bellman-Ford)";
}

inline std::optional<AlgorithmType> parseAlgorithmType(const std::string& raw) {
    std::string lower;
    lower.reserve(raw.size());
    for (unsigned char ch : raw) {
        lower.push_back(static_cast<char>(std::tolower(ch)));
    }
    if (lower == "dijkstra" || lower == "dij") {
        return AlgorithmType::DIJKSTRA;
    }
    if (lower == "distance_vector" || lower == "distance-vector" || lower == "dv" ||
        lower == "bellman_ford" || lower == "bellman-ford") {
        return AlgorithmType::DISTANCE_VECTOR;
    }
    return std::nullopt;
}

/**
 * @brief Result wrapper for validated mutating operations on Network.
 */
struct OperationResult {
    bool ok = false;
    std::string error;
    int entityId = -1;

    static OperationResult success(int id = -1) {
        return OperationResult{true, "", id};
    }

    static OperationResult failure(std::string message) {
        return OperationResult{false, std::move(message), -1};
    }
};

/**
 * @brief Single step in an algorithm execution trace.
 */
struct StepEvent {
    std::string message;
    std::string type;  // "extract", "relax", "round", "info", "error"
    int nodeId = -1;
    int edgeId = -1;
};

/**
 * @brief Result returned by RoutingAlgorithm::findShortestPath.
 */
struct RouteResult {
    AlgorithmType algorithm = AlgorithmType::DIJKSTRA;
    std::string algorithmName;
    int sourceId = -1;
    int targetId = -1;
    bool reachable = false;
    std::vector<int> path;
    std::vector<std::string> pathNames;
    int totalCost = 0;
    int hopCount = 0;
    long long executionTimeUs = 0;
    int convergenceSteps = 0;
    std::vector<StepEvent> steps;
    std::string error;
};

/**
 * @brief Single destination entry inside a router's forwarding table.
 */
struct ForwardingEntry {
    int destinationId = -1;
    std::string destinationName;
    int nextHopId = -1;
    std::string nextHopName;
    int cost = -1;
    bool reachable = false;
};

/**
 * @brief Complete forwarding table for one source router.
 */
struct RouterForwardingTable {
    int routerId = -1;
    std::string routerName;
    bool routerActive = true;
    std::vector<ForwardingEntry> entries;
};

/**
 * @brief Single hop traversed by a simulated packet.
 */
struct PacketHop {
    int fromId = -1;
    int toId = -1;
    int edgeId = -1;
    int cost = 0;
    std::string status;  // "forwarded", "delivered", "failed"
};

/**
 * @brief Immutable snapshot of a simulated packet transmission.
 */
struct PacketRecord {
    std::string id;
    int sourceId = -1;
    int targetId = -1;
    AlgorithmType algorithm = AlgorithmType::DIJKSTRA;
    std::string algorithmName;
    std::vector<PacketHop> hops;
    bool delivered = false;
    std::string failureReason;
    int totalCost = 0;
    std::string timestamp;
    std::string retriedFrom;
    bool found = true;
};

/**
 * @brief Side-by-side comparison of Dijkstra vs Distance Vector on one query.
 */
struct AlgorithmComparison {
    int sourceId = -1;
    int targetId = -1;
    RouteResult dijkstra;
    RouteResult distanceVector;
    bool optimalMatch = false;
};

/**
 * @brief Summary statistics of the current network topology.
 */
struct NetworkStats {
    int routerCount = 0;
    int activeRouters = 0;
    int linkCount = 0;
    int activeLinks = 0;
};

/**
 * @brief Summary statistics of simulated packets.
 */
struct PacketStats {
    int packetsSent = 0;
    int packetsDelivered = 0;
    int packetsFailed = 0;
};

/**
 * @brief Structured OOP Pillar metadata for educational & viva inspection.
 */
struct OopPillarInfo {
    std::string key;
    std::string title;
    std::vector<std::string> classesInvolved;
    std::string description;
    std::string codeExample;
};

/**
 * @brief Structured OOP Class metadata for educational & viva inspection.
 */
struct OopClassInfo {
    std::string name;
    std::string role;
    std::vector<std::string> pillars;
    std::vector<std::string> keyMethods;
    std::vector<std::string> relationships;
    bool isAbstract = false;
};

/**
 * @brief Viva question and model answer.
 */
struct VivaQuestion {
    std::string question;
    std::string answer;
};

/**
 * @brief Complete OOP reference payload.
 */
struct OopReferenceData {
    std::vector<OopPillarInfo> pillars;
    std::vector<OopClassInfo> classes;
    std::vector<VivaQuestion> vivaQuestions;
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_TYPES_HPP
