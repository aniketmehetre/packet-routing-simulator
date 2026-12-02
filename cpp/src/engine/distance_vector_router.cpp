#include "engine/distance_vector_router.hpp"

#include <chrono>
#include <limits>
#include <sstream>
#include <unordered_map>
#include <utility>

namespace engine {

namespace {

constexpr int kInfinity = std::numeric_limits<int>::max() / 4;

struct IndexedEdge {
    int toIdx;
    int cost;
};

struct DvMatrixResult {
    std::vector<std::vector<int>> dist;
    std::vector<std::vector<int>> nextHopIdx;
    std::vector<StepEvent> steps;
    int rounds = 0;
    long long elapsedUs = 0;
};

std::unordered_map<int, int> buildIdToIndex(const std::vector<Node>& routers) {
    std::unordered_map<int, int> map;
    map.reserve(routers.size());
    for (int i = 0; i < static_cast<int>(routers.size()); ++i) {
        map[routers[i].getId()] = i;
    }
    return map;
}

DvMatrixResult runBellmanFordAllPairs(const Network& network,
                                      const std::vector<Node>& routers,
                                      const std::unordered_map<int, int>& idToIdx) {
    auto startTime = std::chrono::steady_clock::now();

    const int n = static_cast<int>(routers.size());
    DvMatrixResult res;
    res.dist.assign(n, std::vector<int>(n, kInfinity));
    res.nextHopIdx.assign(n, std::vector<int>(n, -1));

    std::vector<std::vector<IndexedEdge>> adj(n);
    for (int u = 0; u < n; ++u) {
        if (!routers[u].isActive()) {
            continue;
        }
        res.dist[u][u] = 0;
        res.nextHopIdx[u][u] = u;
        std::vector<NeighborEdge> neighbors = network.getActiveNeighbors(routers[u].getId());
        for (const NeighborEdge& edge : neighbors) {
            auto it = idToIdx.find(edge.neighborId);
            if (it != idToIdx.end()) {
                adj[u].push_back(IndexedEdge{it->second, edge.cost});
            }
        }
    }

    for (int round = 1; round <= n; ++round) {
        std::vector<std::vector<int>> nextDist = res.dist;
        std::vector<std::vector<int>> nextHop = res.nextHopIdx;
        int improvements = 0;

        for (int u = 0; u < n; ++u) {
            if (!routers[u].isActive()) {
                continue;
            }
            for (const IndexedEdge& edge : adj[u]) {
                int v = edge.toIdx;
                int w = edge.cost;
                for (int dst = 0; dst < n; ++dst) {
                    if (res.dist[v][dst] >= kInfinity) {
                        continue;
                    }
                    int candidate = res.dist[v][dst] + w;
                    if (candidate < nextDist[u][dst]) {
                        nextDist[u][dst] = candidate;
                        nextHop[u][dst] = v;
                        ++improvements;
                    }
                }
            }
        }

        res.dist = std::move(nextDist);
        res.nextHopIdx = std::move(nextHop);

        if (improvements == 0) {
            break;
        }

        ++res.rounds;
        std::ostringstream msg;
        msg << "Round " << round
            << ": every active router exchanges vectors with its neighbors, " << improvements
            << " route" << (improvements == 1 ? "" : "s") << " improved";
        res.steps.push_back(StepEvent{msg.str(), "round", -1, -1});
    }

    if (res.steps.empty()) {
        res.steps.push_back(StepEvent{
            "Converged immediately (0 route improvements needed)", "info", -1, -1});
    }

    auto endTime = std::chrono::steady_clock::now();
    res.elapsedUs =
        std::chrono::duration_cast<std::chrono::microseconds>(endTime - startTime).count();
    return res;
}

}  // namespace

RouteResult DistanceVectorRouter::findShortestPath(const Network& network,
                                                   int srcId,
                                                   int dstId) const {
    RouteResult result;
    result.algorithm = AlgorithmType::DISTANCE_VECTOR;
    result.algorithmName = name();
    result.sourceId = srcId;
    result.targetId = dstId;

    const Node* srcNode = network.findRouter(srcId);
    if (srcNode == nullptr) {
        result.error = "Source router ID " + std::to_string(srcId) + " does not exist.";
        result.steps.push_back(StepEvent{result.error, "error", srcId, -1});
        return result;
    }
    const Node* dstNode = network.findRouter(dstId);
    if (dstNode == nullptr) {
        result.error = "Destination router ID " + std::to_string(dstId) + " does not exist.";
        result.steps.push_back(StepEvent{result.error, "error", dstId, -1});
        return result;
    }
    if (!srcNode->isActive()) {
        result.error = "Source router '" + srcNode->getName() + "' is inactive.";
        result.steps.push_back(StepEvent{result.error, "error", srcId, -1});
        return result;
    }
    if (!dstNode->isActive()) {
        result.error = "Destination router '" + dstNode->getName() + "' is inactive.";
        result.steps.push_back(StepEvent{result.error, "error", dstId, -1});
        return result;
    }

    const std::vector<Node>& routers = network.getRouters();
    std::unordered_map<int, int> idToIdx = buildIdToIndex(routers);
    int srcIdx = idToIdx[srcId];
    int dstIdx = idToIdx[dstId];

    DvMatrixResult dv = runBellmanFordAllPairs(network, routers, idToIdx);
    result.executionTimeUs = dv.elapsedUs;
    result.convergenceSteps = dv.rounds;
    result.steps = std::move(dv.steps);

    if (dv.dist[srcIdx][dstIdx] >= kInfinity) {
        result.reachable = false;
        result.error = "No active path from '" + srcNode->getName() + "' to '" +
                       dstNode->getName() + "'.";
        result.steps.push_back(StepEvent{result.error, "error", dstId, -1});
        return result;
    }

    int cur = srcIdx;
    result.path.push_back(routers[cur].getId());
    result.pathNames.push_back(routers[cur].getName());

    const std::size_t maxSteps = routers.size();
    while (cur != dstIdx && result.path.size() <= maxSteps) {
        int nextIdx = dv.nextHopIdx[cur][dstIdx];
        if (nextIdx < 0) {
            result.path.clear();
            result.pathNames.clear();
            result.reachable = false;
            result.error = "Routing table broken while reconstructing path.";
            return result;
        }
        cur = nextIdx;
        result.path.push_back(routers[cur].getId());
        result.pathNames.push_back(routers[cur].getName());
    }

    if (cur != dstIdx) {
        result.path.clear();
        result.pathNames.clear();
        result.reachable = false;
        result.error = "Path reconstruction exceeded router count.";
        return result;
    }

    result.totalCost = dv.dist[srcIdx][dstIdx];
    result.hopCount = result.path.empty() ? 0 : static_cast<int>(result.path.size()) - 1;
    result.reachable = true;
    return result;
}

RouterForwardingTable DistanceVectorRouter::buildRoutingTable(const Network& network,
                                                              int srcId) const {
    RouterForwardingTable emptyTable;
    emptyTable.routerId = srcId;
    const Node* srcNode = network.findRouter(srcId);
    if (srcNode == nullptr) {
        return emptyTable;
    }

    std::vector<RouterForwardingTable> all = buildAllRoutingTables(network);
    for (RouterForwardingTable& table : all) {
        if (table.routerId == srcId) {
            return table;
        }
    }
    return emptyTable;
}

std::vector<RouterForwardingTable> DistanceVectorRouter::buildAllRoutingTables(
    const Network& network) const {
    const std::vector<Node>& routers = network.getRouters();
    std::unordered_map<int, int> idToIdx = buildIdToIndex(routers);
    DvMatrixResult dv = runBellmanFordAllPairs(network, routers, idToIdx);

    const int n = static_cast<int>(routers.size());
    std::vector<RouterForwardingTable> tables;
    tables.reserve(n);

    for (int u = 0; u < n; ++u) {
        RouterForwardingTable table;
        table.routerId = routers[u].getId();
        table.routerName = routers[u].getName();
        table.routerActive = routers[u].isActive();

        for (int dst = 0; dst < n; ++dst) {
            if (dst == u) {
                continue;
            }
            ForwardingEntry entry;
            entry.destinationId = routers[dst].getId();
            entry.destinationName = routers[dst].getName();

            if (routers[u].isActive() && routers[dst].isActive() &&
                dv.dist[u][dst] < kInfinity && dv.nextHopIdx[u][dst] >= 0) {
                int hopIdx = dv.nextHopIdx[u][dst];
                entry.nextHopId = routers[hopIdx].getId();
                entry.nextHopName = routers[hopIdx].getName();
                entry.cost = dv.dist[u][dst];
                entry.reachable = true;
            } else {
                entry.nextHopId = -1;
                entry.nextHopName = "unreachable";
                entry.cost = -1;
                entry.reachable = false;
            }
            table.entries.push_back(std::move(entry));
        }
        tables.push_back(std::move(table));
    }

    return tables;
}

}  // namespace engine
