#ifndef PACKET_SIM_ENGINE_ROUTING_ALGORITHM_HPP
#define PACKET_SIM_ENGINE_ROUTING_ALGORITHM_HPP

#include <string>
#include <vector>

#include "engine/network.hpp"
#include "engine/types.hpp"

namespace engine {

/**
 * @brief Abstract base class defining the contract for routing engines.
 *
 * Demonstrates Abstraction (exposing high-level shortest-path and forwarding
 * table operations while hiding graph-traversal mechanics) and enables
 * Runtime Polymorphism via virtual dispatch in PacketSimulator.
 */
class RoutingAlgorithm {
public:
    virtual ~RoutingAlgorithm() = default;

    virtual AlgorithmType type() const = 0;
    virtual std::string name() const = 0;

    virtual RouteResult findShortestPath(const Network& network,
                                         int srcId,
                                         int dstId) const = 0;

    virtual RouterForwardingTable buildRoutingTable(const Network& network,
                                                    int srcId) const = 0;

    virtual std::vector<RouterForwardingTable> buildAllRoutingTables(
        const Network& network) const = 0;
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_ROUTING_ALGORITHM_HPP
