#include <cassert>
#include <cstdio>
#include <iostream>
#include <string>
#include <vector>

#include "engine/engine.hpp"

using namespace engine;

namespace {

int g_testsPassed = 0;

void check(bool condition, const std::string& label) {
    if (!condition) {
        std::cerr << "[FAIL] " << label << "\n";
        std::exit(1);
    }
    ++g_testsPassed;
}

void testNodeAndEdgeEncapsulation() {
    Router r(10, "Core_X", "10.10.1.1", true, 12.5, 45.0);
    check(r.getId() == 10, "Router getId");
    check(r.getName() == "Core_X", "Router getName");
    check(r.getIpAddress() == "10.10.1.1", "Router getIpAddress");
    check(r.isActive(), "Router isActive");
    check(!r.setName(""), "Router rejects empty name");
    check(!r.setIpAddress(""), "Router rejects empty IP");
    r.deactivate();
    check(!r.isActive(), "Router deactivate");
    r.activate();
    check(r.isActive(), "Router activate");

    Link l(5, 0, 1, 7, true, true);
    check(l.getId() == 5, "Link getId");
    check(l.getFromId() == 0 && l.getToId() == 1, "Link endpoints");
    check(l.getCost() == 7, "Link cost");
    check(!l.setCost(0), "Link rejects cost 0");
    check(!l.setCost(-3), "Link rejects negative cost");
    check(l.setCost(12) && l.getCost() == 12, "Link updates positive cost");
}

void testSampleTopologyRoutingAndReroute() {
    Network net(true);
    NetworkStats stats = net.getStats();
    check(stats.routerCount == 7 && stats.activeRouters == 7, "Sample topology has 7 active routers");
    check(stats.linkCount == 9 && stats.activeLinks == 9, "Sample topology has 9 active links");

    DijkstraRouter dijkstra;
    DistanceVectorRouter dv;

    RouteResult d1 = dijkstra.findShortestPath(net, 0, 6);
    check(d1.reachable, "Gateway -> Endpoint_B reachable on intact sample");
    check(d1.totalCost == 5, "Gateway -> Endpoint_B optimal cost is 5");
    check(d1.hopCount == 3, "Gateway -> Endpoint_B hopCount is 3");
    check(d1.path == std::vector<int>({0, 1, 4, 6}),
          "Gateway -> Endpoint_B path is 0->1->4->6");
    check(!d1.steps.empty(), "Dijkstra emits trace steps");

    RouteResult dv1 = dv.findShortestPath(net, 0, 6);
    check(dv1.reachable && dv1.totalCost == 5, "DV matches optimal cost 5 on intact sample");
    check(dv1.path == std::vector<int>({0, 1, 4, 6}), "DV path matches 0->1->4->6");
    check(dv1.convergenceSteps > 0, "DV tracks convergence rounds");

    // Cut Core_East <-> Agg_South (link id 3)
    OperationResult cutRes = net.editLink(3, std::nullopt, false, std::nullopt);
    check(cutRes.ok, "Cut Core_East <-> Agg_South link");

    RouteResult d2 = dijkstra.findShortestPath(net, 0, 6);
    check(d2.reachable && d2.totalCost == 9, "Rerouted Dijkstra cost is 9 after link 3 cut");
    check(d2.path == std::vector<int>({0, 2, 3, 5, 6}),
          "Rerouted path is Gateway->Core_West->Agg_North->Endpoint_A->Endpoint_B");

    RouteResult dv2 = dv.findShortestPath(net, 0, 6);
    check(dv2.reachable && dv2.totalCost == 9, "Rerouted DV cost is 9 after link 3 cut");
    check(dv2.path == d2.path, "Rerouted DV path matches Dijkstra");

    // Restore link 3 and verify route returns to cost 5
    check(net.editLink(3, std::nullopt, true, std::nullopt).ok, "Restore link 3");
    RouteResult d3 = dijkstra.findShortestPath(net, 0, 6);
    check(d3.reachable && d3.totalCost == 5, "Restored route cost returns to 5");
}

void testInactiveAndDisconnectedAndDirected() {
    Network net(true);
    DijkstraRouter dijkstra;
    DistanceVectorRouter dv;

    // Deactivate Core_East (1) -> must reroute via Core_West (cost 9)
    check(net.updateRouter(1, std::nullopt, std::nullopt, false, std::nullopt, std::nullopt).ok,
          "Deactivate Core_East");
    RouteResult rerouted = dijkstra.findShortestPath(net, 0, 6);
    check(rerouted.reachable && rerouted.totalCost == 9, "Reroute around inactive Core_East");

    // Cut Core_West <-> Agg_North (link 4) and Core_West <-> Agg_South (link 5) -> disconnected!
    check(net.editLink(4, std::nullopt, false, std::nullopt).ok, "Cut link 4");
    check(net.editLink(5, std::nullopt, false, std::nullopt).ok, "Cut link 5");

    RouteResult dUnreach = dijkstra.findShortestPath(net, 0, 6);
    RouteResult dvUnreach = dv.findShortestPath(net, 0, 6);
    check(!dUnreach.reachable && !dUnreach.error.empty(), "Dijkstra reports unreachable");
    check(!dvUnreach.reachable && !dvUnreach.error.empty(), "DV reports unreachable");

    // Directed (unidirectional) graph test
    Network dirNet(false);
    auto rA = dirNet.addRouter("A", "10.1.0.1");
    auto rB = dirNet.addRouter("B", "10.1.0.2");
    check(rA.ok && rB.ok, "Add directed test routers");
    check(dirNet.addLink(rA.entityId, rB.entityId, 4, false, true).ok, "Add unidirectional A->B");

    RouteResult forward = dijkstra.findShortestPath(dirNet, rA.entityId, rB.entityId);
    RouteResult reverse = dijkstra.findShortestPath(dirNet, rB.entityId, rA.entityId);
    check(forward.reachable && forward.totalCost == 4, "Unidirectional A->B reachable");
    check(!reverse.reachable, "Unidirectional B->A unreachable");
}

void testValidationAndInvalidInputs() {
    Network net(true);
    check(!net.addRouter("   ").ok, "Reject empty router name");
    check(!net.addRouter("Gateway").ok, "Reject duplicate router name");
    check(!net.addRouter("BadIpRouter", "999.1.1.1").ok, "Reject invalid IPv4");
    check(!net.removeRouter(999).ok, "Reject remove non-existent router");
    check(!net.renameRouter(0, "Core_East").ok, "Reject rename collision");
    check(!net.addLink(0, 999, 5).ok, "Reject link to non-existent router");
    check(!net.addLink(0, 0, 5).ok, "Reject self-loop link");
    check(!net.addLink(0, 1, 0).ok, "Reject zero-cost link");
    check(!net.addLink(0, 1, -4).ok, "Reject negative-cost link");
    check(!net.editLink(999, 3, true, true).ok, "Reject edit non-existent link");
    check(!net.editLink(0, 0, true, true).ok, "Reject edit link cost 0");
    check(!net.removeLink(999).ok, "Reject remove non-existent link");

    // Malformed config must not corrupt existing 7-router topology
    std::string badConfig = "FORMAT wrong-v0\nROUTER 0 X 10.0.0.1 1 0 0\n";
    OperationResult loadBad = net.loadFromConfigString(badConfig);
    check(!loadBad.ok && !loadBad.error.empty(), "Reject invalid config header");
    check(net.getStats().routerCount == 7 && net.getStats().linkCount == 9,
          "Network intact after failed config load");

    std::string badLinkConfig =
        "FORMAT packet-sim-v1\nROUTER 0 R0 10.0.0.1 1 0 0\nLINK 0 0 99 5 1 1\n";
    check(!net.loadFromConfigString(badLinkConfig).ok, "Reject config with dangling link endpoint");
    check(net.getStats().routerCount == 7, "Network intact after dangling link config");

    // Removing a router removes incident edges
    check(net.removeRouter(1).ok, "Remove Core_East");
    check(!net.hasRouter(1), "Core_East gone");
    check(!net.hasLink(0) && !net.hasLink(2) && !net.hasLink(3),
          "Incident edges of Core_East removed");
}

void testForwardingTablesAndDvConvergence() {
    Network net(true);
    DijkstraRouter dijkstra;
    DistanceVectorRouter dv;

    std::vector<RouterForwardingTable> dTables = dijkstra.buildAllRoutingTables(net);
    std::vector<RouterForwardingTable> dvTables = dv.buildAllRoutingTables(net);
    check(dTables.size() == 7 && dvTables.size() == 7, "All 7 forwarding tables built");

    // Gateway (id 0) -> Endpoint_B (id 6) next hop should be Core_East (id 1), cost 5
    bool foundEntry = false;
    for (const ForwardingEntry& e : dvTables[0].entries) {
        if (e.destinationId == 6) {
            foundEntry = true;
            check(e.reachable && e.cost == 5 && e.nextHopId == 1,
                  "DV table Gateway->Endpoint_B uses Core_East with cost 5");
        }
    }
    check(foundEntry, "Gateway table contains Endpoint_B entry");
}

void testPacketSimulatorPolymorphismAndRetry() {
    Network net(true);
    PacketSimulator sim(AlgorithmType::DIJKSTRA);

    check(sim.getDefaultAlgorithm() == AlgorithmType::DIJKSTRA, "Default algorithm is Dijkstra");
    check(sim.getActiveAlgorithm()->type() == AlgorithmType::DIJKSTRA,
          "Active polymorphic pointer points to DijkstraRouter");

    PacketRecord p1 = sim.sendPacket(net, 0, 6);
    check(p1.id == "PKT-001", "First packet ID is PKT-001");
    check(p1.delivered && p1.totalCost == 5, "PKT-001 delivered with cost 5");
    check(p1.hops.size() == 3, "PKT-001 traversed 3 hops");
    check(p1.hops.back().status == "delivered", "Final hop marked delivered");

    // Switch algorithm at runtime via polymorphism
    sim.setDefaultAlgorithm(AlgorithmType::DISTANCE_VECTOR);
    check(sim.getActiveAlgorithm()->type() == AlgorithmType::DISTANCE_VECTOR,
          "Active polymorphic pointer switched to DistanceVectorRouter");

    AlgorithmComparison cmp = sim.compareAlgorithms(net, 0, 6);
    check(cmp.optimalMatch && cmp.dijkstra.totalCost == 5 && cmp.distanceVector.totalCost == 5,
          "Algorithm comparison matches at cost 5");

    // Disconnect Endpoint_B (cut links 7 and 8) and send packet -> fail
    check(net.editLink(7, std::nullopt, false, std::nullopt).ok, "Cut link 7");
    check(net.editLink(8, std::nullopt, false, std::nullopt).ok, "Cut link 8");

    PacketRecord p2 = sim.sendPacket(net, 0, 6);
    check(p2.id == "PKT-002", "Second packet ID is PKT-002");
    check(!p2.delivered && !p2.failureReason.empty(), "PKT-002 fails cleanly when disconnected");
    check(p2.hops.empty(), "Failed unreachable packet does not fake hops");

    // Restore link 8 and retry PKT-002
    check(net.editLink(8, std::nullopt, true, std::nullopt).ok, "Restore link 8");
    PacketRecord p3 = sim.retryPacket(net, "PKT-002");
    check(p3.found && p3.id == "PKT-003", "Retry creates PKT-003");
    check(p3.delivered && p3.retriedFrom == "PKT-002", "Retry succeeds after link restoration");

    PacketRecord missing = sim.retryPacket(net, "PKT-999");
    check(!missing.found && !missing.delivered, "Retrying missing packet fails cleanly");

    PacketStats stats = sim.getStats();
    check(stats.packetsSent == 3 && stats.packetsDelivered == 2 && stats.packetsFailed == 1,
          "PacketStats counts 3 sent, 2 delivered, 1 failed");
    check(sim.getHistory().size() == 3, "History contains 3 records");
}

void testSaveLoadRoundtripAndPresets() {
    Network net(true);
    check(net.editLink(3, 15, true, false).ok, "Modify link 3 cost=15, unidirectional");
    check(net.updateRouter(2, "Core_West_Renamed", "10.9.9.9", false, 210.5, 315.25).ok,
          "Modify router 2");

    std::string exported = net.saveToConfigString();
    Network reloaded(false);
    OperationResult res = reloaded.loadFromConfigString(exported);
    check(res.ok, "Reload exported config string");
    check(reloaded.getStats().routerCount == 7 && reloaded.getStats().linkCount == 9,
          "Reloaded router and link counts match");
    const Node* r2 = reloaded.findRouter(2);
    check(r2 != nullptr && r2->getName() == "Core_West_Renamed" &&
              r2->getIpAddress() == "10.9.9.9" && !r2->isActive(),
          "Reloaded router attributes preserved");
    const Edge* e3 = reloaded.findLink(3);
    check(e3 != nullptr && e3->getCost() == 15 && !e3->isBidirectional(),
          "Reloaded link attributes preserved");

    // File roundtrip in /tmp
    const std::string tmpPath = "/tmp/packet_sim_engine_roundtrip.net";
    check(net.saveToFile(tmpPath).ok, "Save network to file");
    Network fromFile(false);
    check(fromFile.loadFromFile(tmpPath).ok, "Load network from file");
    check(fromFile.getStats().routerCount == 7, "File roundtrip router count matches");
    std::remove(tmpPath.c_str());

    // 3-router legacy preset
    net.loadPreset3Router();
    check(net.getStats().routerCount == 3 && net.getStats().linkCount == 3,
          "3-router preset has 3 routers and 3 links");
    DijkstraRouter dijkstra;
    RouteResult r1ToR3 = dijkstra.findShortestPath(net, 0, 2);
    check(r1ToR3.reachable && r1ToR3.totalCost == 7 && r1ToR3.path == std::vector<int>({0, 1, 2}),
          "3-router preset R1->R3 chooses R1->R2->R3 cost 7 over direct cost 8");
}

void testOopReference() {
    OopReferenceData ref = OopReference::getReferenceData();
    check(ref.pillars.size() == 5, "OopReference has 5 pillars");
    check(ref.classes.size() == 8, "OopReference has 8 classes");
    check(!ref.vivaQuestions.empty(), "OopReference includes viva Q&A");
}

}  // namespace

int main() {
    testNodeAndEdgeEncapsulation();
    testSampleTopologyRoutingAndReroute();
    testInactiveAndDisconnectedAndDirected();
    testValidationAndInvalidInputs();
    testForwardingTablesAndDvConvergence();
    testPacketSimulatorPolymorphismAndRetry();
    testSaveLoadRoundtripAndPresets();
    testOopReference();

    std::cout << "ALL ENGINE UNIT TESTS PASSED (" << g_testsPassed << " assertions).\n";
    return 0;
}
