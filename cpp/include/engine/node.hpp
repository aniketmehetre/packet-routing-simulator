#ifndef PACKET_SIM_ENGINE_NODE_HPP
#define PACKET_SIM_ENGINE_NODE_HPP

#include <string>

namespace engine {

/**
 * @brief Represents a router/station node in the packet routing network.
 *
 * Demonstrates Encapsulation: all internal attributes are private and only
 * mutated through validated setter methods.
 */
class Node {
private:
    int id_;
    std::string name_;
    std::string ipAddress_;
    bool active_;
    double x_;
    double y_;

public:
    Node() : id_(-1), active_(true), x_(0.0), y_(0.0) {}

    Node(int id,
         std::string name,
         std::string ipAddress,
         bool active = true,
         double x = 0.0,
         double y = 0.0);

    int getId() const { return id_; }
    const std::string& getName() const { return name_; }
    const std::string& getIpAddress() const { return ipAddress_; }
    bool isActive() const { return active_; }
    double getX() const { return x_; }
    double getY() const { return y_; }

    bool setName(const std::string& name);
    bool setIpAddress(const std::string& ipAddress);
    void setActive(bool active) { active_ = active; }
    void activate() { active_ = true; }
    void deactivate() { active_ = false; }
    void setPosition(double x, double y) {
        x_ = x;
        y_ = y;
    }
};

using Router = Node;

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_NODE_HPP
