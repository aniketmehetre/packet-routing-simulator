#ifndef PACKET_SIM_ENGINE_NETWORK_HPP
#define PACKET_SIM_ENGINE_NETWORK_HPP

#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

#include "engine/edge.hpp"
#include "engine/node.hpp"
#include "engine/types.hpp"

namespace engine {

/**
 * @brief Directed neighbor adjacency entry used by routing algorithms.
 */
struct NeighborEdge {
    int neighborId = -1;
    int cost = 0;
    int edgeId = -1;
};

/**
 * @brief Owns the topology graph of Node (Router) and Edge (Link) objects.
 *
 * Demonstrates Composition (lifecycle ownership of nodes and edges) and
 * Encapsulation (all mutations go through validated methods that preserve
 * referential integrity).
 */
class Network {
private:
    std::vector<Node> routers_;
    std::vector<Edge> links_;
    std::unordered_map<int, std::size_t> routerIndexById_;
    std::unordered_map<int, std::size_t> linkIndexById_;
    int nextRouterId_ = 0;
    int nextLinkId_ = 0;

    void rebuildIndices();
    static std::string trim(const std::string& input);
    static bool isValidIpFormat(const std::string& ip);
    std::string generateDefaultIp(int id) const;

public:
    /**
     * @brief Constructs a Network, optionally loading the 7-router sample topology.
     */
    explicit Network(bool loadSample = true);

    // Topology presets & lifecycle
    void clear();
    void resetToSampleTopology();
    void loadPreset3Router();

    // Router CRUD
    OperationResult addRouter(const std::string& name,
                              const std::string& ipAddress = "",
                              bool active = true,
                              double x = 0.0,
                              double y = 0.0);
    OperationResult removeRouter(int id);
    OperationResult renameRouter(int id, const std::string& newName);
    OperationResult updateRouter(int id,
                                 const std::optional<std::string>& name,
                                 const std::optional<std::string>& ipAddress,
                                 const std::optional<bool>& active,
                                 const std::optional<double>& x,
                                 const std::optional<double>& y);
    OperationResult updateRouter(int id,
                                 const std::string& ipAddress,
                                 bool active,
                                 double x,
                                 double y);

    // Link CRUD
    OperationResult addLink(int fromId,
                            int toId,
                            int cost,
                            bool bidirectional = true,
                            bool active = true);
    OperationResult editLink(int id,
                             const std::optional<int>& cost,
                             const std::optional<bool>& active,
                             const std::optional<bool>& bidirectional);
    OperationResult editLink(int id, int cost, bool active, bool bidirectional);
    OperationResult removeLink(int id);

    // Queries
    const std::vector<Node>& getRouters() const { return routers_; }
    const std::vector<Edge>& getLinks() const { return links_; }
    const Node* findRouter(int id) const;
    const Node* findRouterByName(const std::string& name) const;
    const Edge* findLink(int id) const;
    bool hasRouter(int id) const;
    bool hasLink(int id) const;

    /**
     * @brief Returns active outgoing neighbor edges from routerId.
     * Both endpoints and the edge itself must be active.
     */
    std::vector<NeighborEdge> getActiveNeighbors(int routerId) const;

    /**
     * @brief Finds the lowest-cost active edge connecting fromId -> toId.
     */
    const Edge* findBestActiveEdge(int fromId, int toId) const;

    NetworkStats getStats() const;

    // Serialization (packet-sim-v1 format)
    std::string saveToConfigString() const;
    OperationResult loadFromConfigString(const std::string& content);
    OperationResult saveToFile(const std::string& filePath) const;
    OperationResult loadFromFile(const std::string& filePath);
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_NETWORK_HPP
