#ifndef PACKET_SIM_ENGINE_PACKET_HPP
#define PACKET_SIM_ENGINE_PACKET_HPP

#include <string>
#include <vector>

#include "engine/types.hpp"

namespace engine {

/**
 * @brief Represents a simulated network packet with full hop history.
 *
 * Demonstrates Encapsulation: packet metadata, hop trace, delivery status,
 * and timestamps are private and exposed via read-only accessors.
 */
class Packet {
private:
    std::string id_;
    int sourceId_;
    int targetId_;
    AlgorithmType algorithm_;
    std::vector<PacketHop> hops_;
    bool delivered_;
    std::string failureReason_;
    int totalCost_;
    std::string timestamp_;
    std::string retriedFrom_;

public:
    Packet(std::string id,
           int sourceId,
           int targetId,
           AlgorithmType algorithm,
           std::vector<PacketHop> hops,
           bool delivered,
           std::string failureReason,
           int totalCost,
           std::string timestamp,
           std::string retriedFrom = "");

    const std::string& getId() const { return id_; }
    int getSourceId() const { return sourceId_; }
    int getTargetId() const { return targetId_; }
    AlgorithmType getAlgorithm() const { return algorithm_; }
    const std::vector<PacketHop>& getHops() const { return hops_; }
    bool isDelivered() const { return delivered_; }
    const std::string& getFailureReason() const { return failureReason_; }
    int getTotalCost() const { return totalCost_; }
    const std::string& getTimestamp() const { return timestamp_; }
    const std::string& getRetriedFrom() const { return retriedFrom_; }

    PacketRecord toRecord() const;
};

}  // namespace engine

#endif  // PACKET_SIM_ENGINE_PACKET_HPP
