#ifndef PACKET_SIM_ENGINE_EDGE_HPP
#define PACKET_SIM_ENGINE_EDGE_HPP

namespace engine {

/**
 * @brief Represents a weighted communication link between two router nodes.
 *
 * Demonstrates Encapsulation: link endpoints, positive weight cost, and
 * operational state are private and guarded by validation.
 */
class Edge {
private:
    int id_;
    int fromId_;
    int toId_;
    int cost_;
    bool bidirectional_;
    bool active_;

public:
    Edge() : id_(-1), fromId_(-1), toId_(-1), cost_(1), bidirectional_(true), active_(true) {}

    Edge(int id,
         int fromId,
         int toId,
         int cost,
         bool bidirectional = true,
         bool active = true);

    int getId() const { return id_; }
    int getFromId() const { return fromId_; }
    int getToId() const { return toId_; }
    int getCost() const { return cost_; }
    bool isBidirectional() const { return bidirectional_; }
    bool isActive() const { return active_; }

    bool setCost(int cost);
    void setBidirectional(bool bidirectional) { bidirectional_ = bidirectional; }
    void setActive(bool active) { active_ = active; }
    void activate() { active_ = true; }
    void deactivate() { active_ = false; }
};

using Link = Edge;

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_EDGE_HPP
