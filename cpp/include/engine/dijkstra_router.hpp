#ifndef PACKET_SIM_ENGINE_DIJKSTRA_ROUTER_HPP
#define PACKET_SIM_ENGINE_DIJKSTRA_ROUTER_HPP

#include <string>
#include <vector>

#include "engine/routing_algorithm.hpp"

namespace engine {

/**
 * @brief Link-State routing implementation using Dijkstra's algorithm with a min-heap.
 *
 * Demonstrates Inheritance (publicly extends RoutingAlgorithm) and provides
 * step-by-step extraction and edge-relaxation traces.
 */
class DijkstraRouter : public RoutingAlgorithm {
public:
    AlgorithmType type() const override { return AlgorithmType::DIJKSTRA; }
    std::string name() const override { return "Dijkstra (Link-State)"; }

    RouteResult findShortestPath(const Network& network,
                                 int srcId,
                                 int dstId) const override;

    RouterForwardingTable buildRoutingTable(const Network& network,
                                            int srcId) const override;

    std::vector<RouterForwardingTable> buildAllRoutingTables(
        const Network& network) const override;
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_DIJKSTRA_ROUTER_HPP
