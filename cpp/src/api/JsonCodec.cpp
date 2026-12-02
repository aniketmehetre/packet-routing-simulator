#include "api/JsonCodec.hpp"

namespace api {

using nlohmann::json;

json JsonCodec::toJson(const engine::Node& node) {
    return json{
        {"id", node.getId()},
        {"name", node.getName()},
        {"ipAddress", node.getIpAddress()},
        {"active", node.isActive()},
        {"x", node.getX()},
        {"y", node.getY()},
    };
}

json JsonCodec::toJson(const engine::Edge& edge) {
    return json{
        {"id", edge.getId()},
        {"fromId", edge.getFromId()},
        {"toId", edge.getToId()},
        {"cost", edge.getCost()},
        {"bidirectional", edge.isBidirectional()},
        {"active", edge.isActive()},
    };
}

json JsonCodec::toJson(const engine::NetworkStats& netStats,
                       const engine::PacketStats& pktStats) {
    return json{
        {"routerCount", netStats.routerCount},
        {"activeRouters", netStats.activeRouters},
        {"linkCount", netStats.linkCount},
        {"activeLinks", netStats.activeLinks},
        {"packetsSent", pktStats.packetsSent},
        {"packetsDelivered", pktStats.packetsDelivered},
        {"packetsFailed", pktStats.packetsFailed},
    };
}

json JsonCodec::toJson(const engine::Network& network,
                       const engine::PacketSimulator& simulator) {
    json routers = json::array();
    for (const auto& r : network.getRouters()) {
        routers.push_back(toJson(r));
    }

    json links = json::array();
    for (const auto& l : network.getLinks()) {
        links.push_back(toJson(l));
    }

    return json{
        {"defaultAlgorithm", engine::algorithmToString(simulator.getDefaultAlgorithm())},
        {"routers", std::move(routers)},
        {"links", std::move(links)},
        {"stats", toJson(network.getStats(), simulator.getStats())},
    };
}

json JsonCodec::toJson(const engine::StepEvent& step) {
    json obj{
        {"message", step.message},
        {"type", step.type},
    };
    if (step.nodeId >= 0) {
        obj["nodeId"] = step.nodeId;
    }
    if (step.edgeId >= 0) {
        obj["edgeId"] = step.edgeId;
    }
    return obj;
}

json JsonCodec::toJson(
    const engine::RouteResult& result,
    const std::optional<engine::RouterForwardingTable>& nextHopTable) {
    json steps = json::array();
    for (const auto& step : result.steps) {
        steps.push_back(toJson(step));
    }

    json obj{
        {"algorithm", engine::algorithmToString(result.algorithm)},
        {"algorithmName", result.algorithmName},
        {"sourceId", result.sourceId},
        {"targetId", result.targetId},
        {"reachable", result.reachable},
        {"path", result.path},
        {"pathNames", result.pathNames},
        {"cost", result.totalCost},
        {"hops", result.hopCount},
        {"executionTimeUs", result.executionTimeUs},
        {"convergenceSteps", result.convergenceSteps},
        {"steps", std::move(steps)},
    };

    if (nextHopTable.has_value()) {
        json entries = json::array();
        for (const auto& entry : nextHopTable->entries) {
            entries.push_back(toJson(entry));
        }
        obj["nextHopTable"] = std::move(entries);
    }

    if (!result.error.empty()) {
        obj["error"] = result.error;
    }

    return obj;
}

json JsonCodec::toJson(const engine::ForwardingEntry& entry) {
    return json{
        {"destinationId", entry.destinationId},
        {"destinationName", entry.destinationName},
        {"nextHopId", entry.nextHopId},
        {"nextHopName", entry.nextHopName},
        {"cost", entry.cost},
        {"reachable", entry.reachable},
    };
}

json JsonCodec::toJson(const engine::RouterForwardingTable& table) {
    json entries = json::array();
    for (const auto& entry : table.entries) {
        entries.push_back(toJson(entry));
    }
    return json{
        {"routerId", table.routerId},
        {"routerName", table.routerName},
        {"routerActive", table.routerActive},
        {"entries", std::move(entries)},
    };
}

json JsonCodec::toJson(const engine::AlgorithmComparison& comparison) {
    return json{
        {"sourceId", comparison.sourceId},
        {"targetId", comparison.targetId},
        {"optimalMatch", comparison.optimalMatch},
        {"dijkstra", toJson(comparison.dijkstra)},
        {"distanceVector", toJson(comparison.distanceVector)},
    };
}

json JsonCodec::toJson(const engine::PacketHop& hop) {
    return json{
        {"fromId", hop.fromId},
        {"toId", hop.toId},
        {"edgeId", hop.edgeId},
        {"cost", hop.cost},
        {"status", hop.status},
    };
}

json JsonCodec::toJson(const engine::PacketRecord& record) {
    json hopSeq = json::array();
    for (const auto& hop : record.hops) {
        hopSeq.push_back(toJson(hop));
    }

    return json{
        {"id", record.id},
        {"sourceId", record.sourceId},
        {"targetId", record.targetId},
        {"algorithm", engine::algorithmToString(record.algorithm)},
        {"algorithmName", record.algorithmName},
        {"delivered", record.delivered},
        {"failureReason", record.failureReason},
        {"totalCost", record.totalCost},
        {"hops", static_cast<int>(record.hops.size())},
        {"hopSequence", std::move(hopSeq)},
        {"timestamp", record.timestamp},
        {"retriedFrom", record.retriedFrom},
    };
}

json JsonCodec::toJson(const engine::PacketStats& stats) {
    return json{
        {"packetsSent", stats.packetsSent},
        {"packetsDelivered", stats.packetsDelivered},
        {"packetsFailed", stats.packetsFailed},
    };
}

json JsonCodec::toJson(const engine::OopReferenceData& reference) {
    json pillars = json::array();
    for (const auto& p : reference.pillars) {
        pillars.push_back(json{
            {"key", p.key},
            {"title", p.title},
            {"classesInvolved", p.classesInvolved},
            {"description", p.description},
            {"codeExample", p.codeExample},
        });
    }

    json classes = json::array();
    for (const auto& c : reference.classes) {
        classes.push_back(json{
            {"name", c.name},
            {"role", c.role},
            {"pillars", c.pillars},
            {"keyMethods", c.keyMethods},
            {"relationships", c.relationships},
            {"isAbstract", c.isAbstract},
        });
    }

    json viva = json::array();
    for (const auto& q : reference.vivaQuestions) {
        viva.push_back(json{
            {"question", q.question},
            {"answer", q.answer},
        });
    }

    return json{
        {"pillars", std::move(pillars)},
        {"classes", std::move(classes)},
        {"vivaQuestions", std::move(viva)},
    };
}

}  // namespace api
