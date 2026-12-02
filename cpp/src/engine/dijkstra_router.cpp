#include "engine/dijkstra_router.hpp"

#include <algorithm>
#include <chrono>
#include <functional>
#include <limits>
#include <queue>
#include <sstream>
#include <unordered_map>
#include <utility>

namespace engine {

namespace {

constexpr int kInfinity = std::numeric_limits<int>::max() / 4;

struct HeapEntry {
    int dist;
    int nodeIdx;

    bool operator>(const HeapEntry& other) const {
        if (dist != other.dist) {
            return dist > other.dist;
        }
        return nodeIdx > other.nodeIdx;
    }
};

struct DijkstraComputation {
    std::vector<int> dist;
    std::vector<int> parentIdx;
    std::vector<StepEvent> steps;
    int extractions = 0;
    long long elapsedUs = 0;
};

DijkstraComputation runDijkstraFromIndex(
    const Network& network,
    const std::vector<Node>& routers,
    const std::unordered_map<int, int>& idToIdx,
    int srcIdx,
    int targetIdx) {
    auto startTime = std::chrono::steady_clock::now();

    const int n = static_cast<int>(routers.size());
    DijkstraComputation comp;
    comp.dist.assign(n, kInfinity);
    comp.parentIdx.assign(n, -1);
    std::vector<bool> finalized(n, false);

    std::priority_queue<HeapEntry, std::vector<HeapEntry>, std::greater<HeapEntry>> pq;
    comp.dist[srcIdx] = 0;
    pq.push(HeapEntry{0, srcIdx});

    while (!pq.empty()) {
        HeapEntry top = pq.top();
        pq.pop();
        int u = top.nodeIdx;
        if (finalized[u] || top.dist > comp.dist[u]) {
            continue;
        }
        finalized[u] = true;
        ++comp.extractions;

        int uId = routers[u].getId();
        const std::string& uName = routers[u].getName();
        std::vector<std::string> relaxedLogs;

        std::vector<NeighborEdge> neighbors = network.getActiveNeighbors(uId);
        for (const NeighborEdge& edge : neighbors) {
            auto it = idToIdx.find(edge.neighborId);
            if (it == idToIdx.end()) {
                continue;
            }
            int v = it->second;
            if (finalized[v]) {
                continue;
            }
            int candidate = comp.dist[u] + edge.cost;
            if (candidate < comp.dist[v]) {
                comp.dist[v] = candidate;
                comp.parentIdx[v] = u;
                pq.push(HeapEntry{candidate, v});
                relaxedLogs.push_back(routers[v].getName() + "=" + std::to_string(candidate));
            }
        }

        std::ostringstream msg;
        msg << "Extract " << uName << " (cost " << comp.dist[u] << ") -> ";
        if (relaxedLogs.empty()) {
            msg << "nothing to relax";
        } else {
            msg << "relax ";
            for (std::size_t i = 0; i < relaxedLogs.size(); ++i) {
                if (i > 0) {
                    msg << ", ";
                }
                msg << relaxedLogs[i];
            }
        }
        comp.steps.push_back(StepEvent{msg.str(), "extract", uId, -1});

        if (targetIdx >= 0 && u == targetIdx) {
            break;
        }
    }

    auto endTime = std::chrono::steady_clock::now();
    comp.elapsedUs =
        std::chrono::duration_cast<std::chrono::microseconds>(endTime - startTime).count();
    return comp;
}

std::unordered_map<int, int> buildIdToIndex(const std::vector<Node>& routers) {
    std::unordered_map<int, int> map;
    map.reserve(routers.size());
    for (int i = 0; i < static_cast<int>(routers.size()); ++i) {
        map[routers[i].getId()] = i;
    }
    return map;
}

}  // namespace

RouteResult DijkstraRouter::findShortestPath(const Network& network,
                                             int srcId,
                                             int dstId) const {
    RouteResult result;
    result.algorithm = AlgorithmType::DIJKSTRA;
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

    DijkstraComputation comp = runDijkstraFromIndex(network, routers, idToIdx, srcIdx, dstIdx);
    result.executionTimeUs = comp.elapsedUs;
    result.convergenceSteps = comp.extractions;
    result.steps = std::move(comp.steps);

    if (comp.dist[dstIdx] >= kInfinity) {
        result.reachable = false;
        result.error = "No active path from '" + srcNode->getName() + "' to '" +
                       dstNode->getName() + "'.";
        result.steps.push_back(StepEvent{result.error, "error", dstId, -1});
        return result;
    }

    std::vector<int> revIndices;
    for (int cur = dstIdx; cur != -1; cur = comp.parentIdx[cur]) {
        revIndices.push_back(cur);
        if (cur == srcIdx) {
            break;
        }
    }
    std::reverse(revIndices.begin(), revIndices.end());

    for (int idx : revIndices) {
        result.path.push_back(routers[idx].getId());
        result.pathNames.push_back(routers[idx].getName());
    }
    result.totalCost = comp.dist[dstIdx];
    result.hopCount = result.path.empty() ? 0 : static_cast<int>(result.path.size()) - 1;
    result.reachable = true;
    return result;
}

RouterForwardingTable DijkstraRouter::buildRoutingTable(const Network& network,
                                                        int srcId) const {
    RouterForwardingTable table;
    table.routerId = srcId;

    const Node* srcNode = network.findRouter(srcId);
    if (srcNode == nullptr) {
        return table;
    }
    table.routerName = srcNode->getName();
    table.routerActive = srcNode->isActive();

    const std::vector<Node>& routers = network.getRouters();
    if (!srcNode->isActive()) {
        for (const Node& dst : routers) {
            if (dst.getId() == srcId) {
                continue;
            }
            ForwardingEntry entry;
            entry.destinationId = dst.getId();
            entry.destinationName = dst.getName();
            entry.nextHopId = -1;
            entry.nextHopName = "unreachable";
            entry.cost = -1;
            entry.reachable = false;
            table.entries.push_back(std::move(entry));
        }
        return table;
    }

    std::unordered_map<int, int> idToIdx = buildIdToIndex(routers);
    int srcIdx = idToIdx[srcId];
    DijkstraComputation comp = runDijkstraFromIndex(network, routers, idToIdx, srcIdx, -1);

    for (int j = 0; j < static_cast<int>(routers.size()); ++j) {
        if (j == srcIdx) {
            continue;
        }
        ForwardingEntry entry;
        entry.destinationId = routers[j].getId();
        entry.destinationName = routers[j].getName();

        if (comp.dist[j] < kInfinity && routers[j].isActive()) {
            int hopIdx = j;
            while (comp.parentIdx[hopIdx] != -1 && comp.parentIdx[hopIdx] != srcIdx) {
                hopIdx = comp.parentIdx[hopIdx];
            }
            entry.nextHopId = routers[hopIdx].getId();
            entry.nextHopName = routers[hopIdx].getName();
            entry.cost = comp.dist[j];
            entry.reachable = true;
        } else {
            entry.nextHopId = -1;
            entry.nextHopName = "unreachable";
            entry.cost = -1;
            entry.reachable = false;
        }
        table.entries.push_back(std::move(entry));
    }

    return table;
}

std::vector<RouterForwardingTable> DijkstraRouter::buildAllRoutingTables(
    const Network& network) const {
    std::vector<RouterForwardingTable> tables;
    const std::vector<Node>& routers = network.getRouters();
    tables.reserve(routers.size());
    for (const Node& node : routers) {
        tables.push_back(buildRoutingTable(network, node.getId()));
    }
    return tables;
}

}  // namespace engine
