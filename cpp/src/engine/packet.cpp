#include "engine/packet.hpp"

#include <utility>

namespace engine {

Packet::Packet(std::string id,
               int sourceId,
               int targetId,
               AlgorithmType algorithm,
               std::vector<PacketHop> hops,
               bool delivered,
               std::string failureReason,
               int totalCost,
               std::string timestamp,
               std::string retriedFrom)
    : id_(std::move(id)),
      sourceId_(sourceId),
      targetId_(targetId),
      algorithm_(algorithm),
      hops_(std::move(hops)),
      delivered_(delivered),
      failureReason_(std::move(failureReason)),
      totalCost_(totalCost),
      timestamp_(std::move(timestamp)),
      retriedFrom_(std::move(retriedFrom)) {}

PacketRecord Packet::toRecord() const {
    PacketRecord rec;
    rec.id = id_;
    rec.sourceId = sourceId_;
    rec.targetId = targetId_;
    rec.algorithm = algorithm_;
    rec.algorithmName = algorithmDisplayName(algorithm_);
    rec.hops = hops_;
    rec.delivered = delivered_;
    rec.failureReason = failureReason_;
    rec.totalCost = totalCost_;
    rec.timestamp = timestamp_;
    rec.retriedFrom = retriedFrom_;
    rec.found = true;
    return rec;
}

}  // namespace engine
