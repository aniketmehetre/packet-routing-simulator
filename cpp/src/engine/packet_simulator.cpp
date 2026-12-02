#include "engine/packet_simulator.hpp"

#include <ctime>
#include <iomanip>
#include <sstream>
#include <utility>

namespace engine {

PacketSimulator::PacketSimulator(AlgorithmType defaultAlgo)
    : activeAlgorithm_(&dijkstra_), defaultAlgorithmType_(defaultAlgo) {
    setDefaultAlgorithm(defaultAlgo);
}

void PacketSimulator::setDefaultAlgorithm(AlgorithmType algo) {
    defaultAlgorithmType_ = algo;
    if (algo == AlgorithmType::DIJKSTRA) {
        activeAlgorithm_ = &dijkstra_;
    } else {
        activeAlgorithm_ = &distanceVector_;
    }
}

RoutingAlgorithm* PacketSimulator::resolveAlgorithm(
    std::optional<AlgorithmType> algoOverride) const {
    if (!algoOverride.has_value()) {
        return activeAlgorithm_;
    }
    return (*algoOverride == AlgorithmType::DIJKSTRA)
               ? static_cast<RoutingAlgorithm*>(const_cast<DijkstraRouter*>(&dijkstra_))
               : static_cast<RoutingAlgorithm*>(
                     const_cast<DistanceVectorRouter*>(&distanceVector_));
}

std::string PacketSimulator::generateNextPacketId() {
    std::ostringstream oss;
    oss << "PKT-" << std::setw(3) << std::setfill('0') << nextPacketSeq_++;
    return oss.str();
}

std::string PacketSimulator::currentIsoTimestamp() {
    std::time_t now = std::time(nullptr);
    std::tm utc{};
#if defined(_WIN32)
    gmtime_s(&utc, &now);
#else
    gmtime_r(&now, &utc);
#endif
    std::ostringstream oss;
    oss << std::put_time(&utc, "%Y-%m-%dT%H:%M:%SZ");
    return oss.str();
}

RouteResult PacketSimulator::computeRoute(const Network& network,
                                          int srcId,
                                          int dstId,
                                          std::optional<AlgorithmType> algoOverride) const {
    RoutingAlgorithm* algo = resolveAlgorithm(algoOverride);
    return algo->findShortestPath(network, srcId, dstId);
}

RouterForwardingTable PacketSimulator::getForwardingTable(
    const Network& network,
    int routerId,
    std::optional<AlgorithmType> algoOverride) const {
    RoutingAlgorithm* algo = resolveAlgorithm(algoOverride);
    return algo->buildRoutingTable(network, routerId);
}

std::vector<RouterForwardingTable> PacketSimulator::getAllForwardingTables(
    const Network& network,
    std::optional<AlgorithmType> algoOverride) const {
    RoutingAlgorithm* algo = resolveAlgorithm(algoOverride);
    return algo->buildAllRoutingTables(network);
}

PacketRecord PacketSimulator::executeTransmission(const Network& network,
                                                  int srcId,
                                                  int dstId,
                                                  std::optional<AlgorithmType> algoOverride,
                                                  const std::string& retriedFrom) {
    RoutingAlgorithm* algo = resolveAlgorithm(algoOverride);
    RouteResult route = algo->findShortestPath(network, srcId, dstId);

    std::vector<PacketHop> hops;
    bool delivered = false;
    std::string failureReason;
    int totalCost = 0;

    if (route.reachable) {
        delivered = true;
        totalCost = route.totalCost;
        for (std::size_t i = 0; i + 1 < route.path.size(); ++i) {
            int fromId = route.path[i];
            int toId = route.path[i + 1];
            const Edge* edge = network.findBestActiveEdge(fromId, toId);
            if (edge == nullptr) {
                delivered = false;
                failureReason = "Active link disappeared between router " +
                                std::to_string(fromId) + " and " + std::to_string(toId) + ".";
                hops.push_back(PacketHop{fromId, toId, -1, 0, "failed"});
                totalCost = 0;
                break;
            }
            std::string hopStatus = (i + 2 == route.path.size()) ? "delivered" : "forwarded";
            hops.push_back(PacketHop{fromId, toId, edge->getId(), edge->getCost(), hopStatus});
        }
    } else {
        delivered = false;
        failureReason =
            route.error.empty() ? "Destination unreachable from source router." : route.error;
    }

    Packet packet(generateNextPacketId(),
                  srcId,
                  dstId,
                  algo->type(),
                  std::move(hops),
                  delivered,
                  std::move(failureReason),
                  totalCost,
                  currentIsoTimestamp(),
                  retriedFrom);
    history_.push_back(packet);
    return packet.toRecord();
}

PacketRecord PacketSimulator::sendPacket(const Network& network,
                                         int srcId,
                                         int dstId,
                                         std::optional<AlgorithmType> algoOverride) {
    return executeTransmission(network, srcId, dstId, algoOverride, "");
}

PacketRecord PacketSimulator::retryPacket(const Network& network,
                                          const std::string& packetId,
                                          std::optional<AlgorithmType> algoOverride) {
    for (const Packet& pkt : history_) {
        if (pkt.getId() == packetId) {
            return executeTransmission(
                network, pkt.getSourceId(), pkt.getTargetId(), algoOverride, packetId);
        }
    }

    PacketRecord notFound;
    notFound.id = "";
    notFound.delivered = false;
    notFound.found = false;
    notFound.failureReason = "Packet ID '" + packetId + "' not found in simulation history.";
    return notFound;
}

AlgorithmComparison PacketSimulator::compareAlgorithms(const Network& network,
                                                       int srcId,
                                                       int dstId) const {
    AlgorithmComparison cmp;
    cmp.sourceId = srcId;
    cmp.targetId = dstId;
    cmp.dijkstra = dijkstra_.findShortestPath(network, srcId, dstId);
    cmp.distanceVector = distanceVector_.findShortestPath(network, srcId, dstId);
    cmp.optimalMatch = (cmp.dijkstra.reachable == cmp.distanceVector.reachable) &&
                       (!cmp.dijkstra.reachable ||
                        cmp.dijkstra.totalCost == cmp.distanceVector.totalCost);
    return cmp;
}

std::vector<PacketRecord> PacketSimulator::getHistory() const {
    std::vector<PacketRecord> records;
    records.reserve(history_.size());
    for (const Packet& pkt : history_) {
        records.push_back(pkt.toRecord());
    }
    return records;
}

std::optional<PacketRecord> PacketSimulator::findPacket(const std::string& packetId) const {
    for (const Packet& pkt : history_) {
        if (pkt.getId() == packetId) {
            return pkt.toRecord();
        }
    }
    return std::nullopt;
}

PacketStats PacketSimulator::getStats() const {
    PacketStats stats;
    stats.packetsSent = static_cast<int>(history_.size());
    for (const Packet& pkt : history_) {
        if (pkt.isDelivered()) {
            ++stats.packetsDelivered;
        } else {
            ++stats.packetsFailed;
        }
    }
    return stats;
}

void PacketSimulator::clearHistory() {
    history_.clear();
    nextPacketSeq_ = 1;
}

}  // namespace engine
