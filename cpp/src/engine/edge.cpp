#include "engine/edge.hpp"

namespace engine {

Edge::Edge(int id,
           int fromId,
           int toId,
           int cost,
           bool bidirectional,
           bool active)
    : id_(id),
      fromId_(fromId),
      toId_(toId),
      cost_(cost > 0 ? cost : 1),
      bidirectional_(bidirectional),
      active_(active) {}

bool Edge::setCost(int cost) {
    if (cost <= 0) {
        return false;
    }
    cost_ = cost;
    return true;
}

}  // namespace engine
