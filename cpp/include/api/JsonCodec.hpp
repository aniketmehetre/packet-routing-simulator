#ifndef PACKET_SIM_API_JSON_CODEC_HPP
#define PACKET_SIM_API_JSON_CODEC_HPP

#include <optional>
#include <string>
#include <vector>

#include "engine/engine.hpp"
#include "json.hpp"

namespace api {

/**
 * @brief Serializes C++ routing engine domain types to nlohmann::json payloads
 * matching the REST API contract.
 */
class JsonCodec {
public:
    static nlohmann::json toJson(const engine::Node& node);
    static nlohmann::json toJson(const engine::Edge& edge);
    static nlohmann::json toJson(const engine::NetworkStats& netStats,
                                 const engine::PacketStats& pktStats);
    static nlohmann::json toJson(const engine::Network& network,
                                 const engine::PacketSimulator& simulator);

    static nlohmann::json toJson(const engine::StepEvent& step);
    static nlohmann::json toJson(
        const engine::RouteResult& result,
        const std::optional<engine::RouterForwardingTable>& nextHopTable = std::nullopt);

    static nlohmann::json toJson(const engine::ForwardingEntry& entry);
    static nlohmann::json toJson(const engine::RouterForwardingTable& table);

    static nlohmann::json toJson(const engine::AlgorithmComparison& comparison);

    static nlohmann::json toJson(const engine::PacketHop& hop);
    static nlohmann::json toJson(const engine::PacketRecord& record);
    static nlohmann::json toJson(const engine::PacketStats& stats);

    static nlohmann::json toJson(const engine::OopReferenceData& reference);
};

}  // namespace api

#endif  // PACKET_SIM_API_JSON_CODEC_HPP
