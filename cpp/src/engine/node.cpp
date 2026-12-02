#include "engine/node.hpp"

#include <utility>

namespace engine {

Node::Node(int id,
           std::string name,
           std::string ipAddress,
           bool active,
           double x,
           double y)
    : id_(id),
      name_(std::move(name)),
      ipAddress_(std::move(ipAddress)),
      active_(active),
      x_(x),
      y_(y) {}

bool Node::setName(const std::string& name) {
    if (name.empty()) {
        return false;
    }
    name_ = name;
    return true;
}

bool Node::setIpAddress(const std::string& ipAddress) {
    if (ipAddress.empty()) {
        return false;
    }
    ipAddress_ = ipAddress;
    return true;
}

}  // namespace engine
