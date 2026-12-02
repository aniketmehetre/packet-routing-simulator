#include "engine/oop_reference.hpp"

namespace engine {

OopReferenceData OopReference::getReferenceData() {
    OopReferenceData data;

    data.pillars = {
        {
            "encapsulation",
            "1. Encapsulation",
            {"Node", "Edge", "Network", "Packet", "PacketSimulator"},
            "Internal state (router ID, IP, active flag, link cost, adjacency storage, packet "
            "history) is kept private and only mutated through validated public methods such as "
            "addLink(), editLink(), and setCost().",
            "class Edge { private: int cost_; public: bool setCost(int cost); };"
        },
        {
            "abstraction",
            "2. Abstraction",
            {"RoutingAlgorithm"},
            "RoutingAlgorithm defines a clean pure-virtual interface (findShortestPath, "
            "buildRoutingTable, buildAllRoutingTables) so callers invoke routing without knowing "
            "about priority queues or distance-vector tables.",
            "virtual RouteResult findShortestPath(const Network& net, int src, int dst) const = 0;"
        },
        {
            "inheritance",
            "3. Inheritance",
            {"DijkstraRouter", "DistanceVectorRouter"},
            "Both DijkstraRouter and DistanceVectorRouter publicly inherit from RoutingAlgorithm, "
            "reusing its uniform contract while implementing distinct graph algorithms.",
            "class DijkstraRouter : public RoutingAlgorithm { ... };"
        },
        {
            "polymorphism",
            "4. Runtime Polymorphism",
            {"PacketSimulator", "RoutingAlgorithm"},
            "PacketSimulator holds a RoutingAlgorithm* pointer switched at runtime between "
            "DijkstraRouter and DistanceVectorRouter. One virtual call site dispatches two "
            "completely different routing engines.",
            "RoutingAlgorithm* activeAlgorithm_; activeAlgorithm_->findShortestPath(net, s, d);"
        },
        {
            "composition",
            "5. Composition",
            {"Network", "Node", "Edge", "PacketSimulator", "Packet"},
            "Network owns the lifecycle of its Node and Edge objects (removing a router deletes "
            "incident links), and PacketSimulator owns its Packet history and algorithm engines.",
            "class Network { std::vector<Node> routers_; std::vector<Edge> links_; };"
        }
    };

    data.classes = {
        {
            "RoutingAlgorithm",
            "Abstract base class defining the shortest-path and forwarding-table contract.",
            {"abstraction", "inheritance", "polymorphism"},
            {"type()", "name()", "findShortestPath()", "buildRoutingTable()", "buildAllRoutingTables()"},
            {"Base class for DijkstraRouter and DistanceVectorRouter", "Used by PacketSimulator"},
            true
        },
        {
            "DijkstraRouter",
            "Link-State routing engine using a min-heap priority_queue with extraction/relaxation logs.",
            {"inheritance", "polymorphism"},
            {"findShortestPath()", "buildRoutingTable()", "buildAllRoutingTables()"},
            {"Inherits from RoutingAlgorithm"},
            false
        },
        {
            "DistanceVectorRouter",
            "Distributed Bellman-Ford engine running synchronous neighbor-exchange rounds with early stop.",
            {"inheritance", "polymorphism"},
            {"findShortestPath()", "buildRoutingTable()", "buildAllRoutingTables()"},
            {"Inherits from RoutingAlgorithm"},
            false
        },
        {
            "PacketSimulator",
            "High-level simulation controller managing runtime algorithm switching, packet transmission, retries, and algorithm comparison.",
            {"polymorphism", "composition", "encapsulation"},
            {"setDefaultAlgorithm()", "sendPacket()", "retryPacket()", "compareAlgorithms()", "getHistory()"},
            {"Holds RoutingAlgorithm*", "Composes Packet history"},
            false
        },
        {
            "Network",
            "Owns routers and links, enforces topology invariants, computes active neighbors, and supports config serialization.",
            {"encapsulation", "composition"},
            {"addRouter()", "removeRouter()", "addLink()", "editLink()", "saveToConfigString()", "loadFromConfigString()"},
            {"Composes Node and Edge collections"},
            false
        },
        {
            "Packet",
            "Immutable record of a simulated packet traversal including hop-by-hop link IDs, costs, and failure diagnostics.",
            {"encapsulation", "composition"},
            {"getId()", "getHops()", "isDelivered()", "getFailureReason()", "toRecord()"},
            {"Owned by PacketSimulator"},
            false
        },
        {
            "Node",
            "Represents a router/station (aliased as Router) with ID, name, IPv4 address, active state, and 2D coordinates.",
            {"encapsulation", "composition"},
            {"getId()", "getName()", "getIpAddress()", "isActive()", "setPosition()"},
            {"Owned by Network"},
            false
        },
        {
            "Edge",
            "Represents a weighted link (aliased as Link) with endpoints, positive cost, bidirectional flag, and active state.",
            {"encapsulation", "composition"},
            {"getId()", "getFromId()", "getToId()", "getCost()", "isBidirectional()", "setCost()"},
            {"Owned by Network"},
            false
        }
    };

    data.vivaQuestions = {
        {
            "How does PacketSimulator demonstrate Runtime Polymorphism?",
            "PacketSimulator stores a base-class pointer RoutingAlgorithm* activeAlgorithm_. "
            "Switching the default algorithm updates this pointer to &dijkstra_ or &distanceVector_. "
            "Calling activeAlgorithm_->findShortestPath(...) resolves via the vtable at runtime."
        },
        {
            "Why is RoutingAlgorithm an abstract class instead of a concrete class?",
            "There is no single generic routing behavior. Pure virtual methods force every concrete "
            "engine (DijkstraRouter, DistanceVectorRouter) to implement shortest-path and table "
            "computation while hiding internal data structures from callers."
        },
        {
            "How is Composition modeled differently from Inheritance here?",
            "DijkstraRouter IS-A RoutingAlgorithm (Inheritance), whereas Network HAS-A collection of "
            "Node and Edge objects (Composition). When a router is removed from Network, all incident "
            "edges are cleaned up automatically to preserve referential integrity."
        },
        {
            "What is the time complexity difference between Dijkstra and Distance Vector?",
            "Dijkstra runs in O((V + E) log V) using a min-heap priority queue with global topology "
            "visibility. Distributed Bellman-Ford (Distance Vector) runs in O(V * E) per source "
            "(or synchronous rounds over V nodes and E links) using only neighbor vector exchanges."
        },
        {
            "Why does Distance Vector stop early in this simulator?",
            "Each synchronous round counts how many routing entries improved. Once an entire round "
            "produces zero improvements, all shortest paths have converged and further rounds are skipped."
        },
        {
            "How does the engine prevent invalid graph states?",
            "Network validates non-empty unique router names, IPv4 formatting, existing endpoints, "
            "non-self-loop edges, and positive link costs (> 0), returning OperationResult errors "
            "without mutating state. Config loading validates atomically into a temporary Network."
        }
    };

    return data;
}

}  // namespace engine
