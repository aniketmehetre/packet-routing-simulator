#ifndef PACKET_SIM_ENGINE_PACKET_SIMULATOR_HPP
#define PACKET_SIM_ENGINE_PACKET_SIMULATOR_HPP

#include <optional>
#include <string>
#include <vector>

#include "engine/dijkstra_router.hpp"
#include "engine/distance_vector_router.hpp"
#include "engine/network.hpp"
#include "engine/packet.hpp"
#include "engine/routing_algorithm.hpp"
#include "engine/types.hpp"

namespace engine {

/**
 * @brief Orchestrates packet transmission, retries, and algorithm comparison.
 *
 * Demonstrates Runtime Polymorphism (holds a RoutingAlgorithm* pointer switched
 * between DijkstraRouter and DistanceVectorRouter at runtime) and Composition
 * (owns its concrete algorithm instances and Packet history).
 */
class PacketSimulator {
private:
    DijkstraRouter dijkstra_;
    DistanceVectorRouter distanceVector_;
    RoutingAlgorithm* activeAlgorithm_;
    AlgorithmType defaultAlgorithmType_;
    std::vector<Packet> history_;
    int nextPacketSeq_ = 1;

    RoutingAlgorithm* resolveAlgorithm(std::optional<AlgorithmType> algoOverride) const;
    std::string generateNextPacketId();
    static std::string currentIsoTimestamp();

    PacketRecord executeTransmission(const Network& network,
                                     int srcId,
                                     int dstId,
                                     std::optional<AlgorithmType> algoOverride,
                                     const std::string& retriedFrom);

public:
    explicit PacketSimulator(AlgorithmType defaultAlgo = AlgorithmType::DIJKSTRA);

    void setDefaultAlgorithm(AlgorithmType algo);
    AlgorithmType getDefaultAlgorithm() const { return defaultAlgorithmType_; }
    const RoutingAlgorithm* getActiveAlgorithm() const { return activeAlgorithm_; }

    /**
     * @brief Computes a route using either the active polymorphic algorithm or an override.
     */
    RouteResult computeRoute(const Network& network,
                             int srcId,
                             int dstId,
                             std::optional<AlgorithmType> algoOverride = std::nullopt) const;

    /**
     * @brief Builds forwarding table(s) using the active polymorphic algorithm or an override.
     */
    RouterForwardingTable getForwardingTable(
        const Network& network,
        int routerId,
        std::optional<AlgorithmType> algoOverride = std::nullopt) const;

    std::vector<RouterForwardingTable> getAllForwardingTables(
        const Network& network,
        std::optional<AlgorithmType> algoOverride = std::nullopt) const;

    /**
     * @brief Simulates sending a packet hop-by-hop across the network and records the result.
     */
    PacketRecord sendPacket(const Network& network,
                            int srcId,
                            int dstId,
                            std::optional<AlgorithmType> algoOverride = std::nullopt);

    /**
     * @brief Retries a previously recorded packet using the current network topology.
     */
    PacketRecord retryPacket(const Network& network,
                             const std::string& packetId,
                             std::optional<AlgorithmType> algoOverride = std::nullopt);

    /**
     * @brief Runs both Dijkstra and Distance Vector side-by-side and checks optimality match.
     */
    AlgorithmComparison compareAlgorithms(const Network& network,
                                            int srcId,
                                            int dstId) const;

    std::vector<PacketRecord> getHistory() const;
    std::optional<PacketRecord> findPacket(const std::string& packetId) const;
    PacketStats getStats() const;
    void clearHistory();
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_PACKET_SIMULATOR_HPP
