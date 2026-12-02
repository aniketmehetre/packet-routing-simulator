#ifndef PACKET_SIM_ENGINE_DISTANCE_VECTOR_ROUTER_HPP
#define PACKET_SIM_ENGINE_DISTANCE_VECTOR_ROUTER_HPP

#include <string>
#include <vector>

#include "engine/routing_algorithm.hpp"

namespace engine {

/**
 * @brief Distributed Bellman-Ford (Distance Vector) routing implementation.
 *
 * Demonstrates Inheritance (publicly extends RoutingAlgorithm). Runs synchronous
 * neighbor-exchange rounds with early stopping when zero routes improve.
 */
class DistanceVectorRouter : public RoutingAlgorithm {
public:
    AlgorithmType type() const override { return AlgorithmType::DISTANCE_VECTOR; }
    std::string name() const override { return "Distance Vector (Bellman-Ford)"; }

    RouteResult findShortestPath(const Network& network,
                                 int srcId,
                                 int dstId) const override;

    RouterForwardingTable buildRoutingTable(const Network& network,
                                            int srcId) const override;

    std::vector<RouterForwardingTable> buildAllRoutingTables(
        const Network& network) const override;
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_DISTANCE_VECTOR_ROUTER_HPP
