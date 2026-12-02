#include <iomanip>
#include <iostream>
#include <limits>
#include <optional>
#include <sstream>
#include <string>
#include <vector>

#include "engine/engine.hpp"

using namespace engine;

namespace {

bool readLineSafe(const std::string& prompt, std::string& out) {
    std::cout << prompt << std::flush;
    if (!std::getline(std::cin, out)) {
        return false;
    }
    return true;
}

bool readIntStrict(const std::string& prompt, int& value, bool& valid) {
    std::string line;
    if (!readLineSafe(prompt, line)) {
        valid = false;
        return false;
    }
    std::istringstream iss(line);
    std::string extra;
    if (!(iss >> value) || (iss >> extra)) {
        valid = false;
        return true;
    }
    valid = true;
    return true;
}

void printTopology(const Network& net) {
    NetworkStats stats = net.getStats();
    std::cout << "\n--- Network Topology (" << stats.activeRouters << "/" << stats.routerCount
              << " routers active, " << stats.activeLinks << "/" << stats.linkCount
              << " links active) ---\n";

    std::cout << "Routers:\n";
    for (const Node& r : net.getRouters()) {
        std::cout << "  [" << r.getId() << "] " << std::left << std::setw(14) << r.getName()
                  << " | IP: " << std::setw(14) << r.getIpAddress()
                  << " | Status: " << (r.isActive() ? "ACTIVE  " : "INACTIVE")
                  << " | Pos: (" << r.getX() << ", " << r.getY() << ")\n";
    }

    std::cout << "Links:\n";
    for (const Edge& e : net.getLinks()) {
        const Node* from = net.findRouter(e.getFromId());
        const Node* to = net.findRouter(e.getToId());
        std::string fromName = from ? from->getName() : "?";
        std::string toName = to ? to->getName() : "?";
        std::cout << "  [" << e.getId() << "] " << fromName << " (" << e.getFromId() << ") "
                  << (e.isBidirectional() ? "<-->" : "--->") << " " << toName << " ("
                  << e.getToId() << ") | Cost: " << std::setw(3) << e.getCost()
                  << " | Status: " << (e.isActive() ? "ACTIVE" : "CUT/DOWN") << "\n";
    }
}

void printRouteResult(const RouteResult& r) {
    std::cout << "\nAlgorithm : " << r.algorithmName << "\n";
    std::cout << "Reachable : " << (r.reachable ? "YES" : "NO") << "\n";
    if (r.reachable) {
        std::cout << "Path      : ";
        for (std::size_t i = 0; i < r.pathNames.size(); ++i) {
            if (i > 0) std::cout << " -> ";
            std::cout << r.pathNames[i] << " (" << r.path[i] << ")";
        }
        std::cout << "\nTotal Cost: " << r.totalCost << " | Hops: " << r.hopCount
                  << " | Steps: " << r.convergenceSteps
                  << " | Time: " << r.executionTimeUs << " us\n";
    } else {
        std::cout << "Reason    : " << r.error << "\n";
    }
    std::cout << "Trace:\n";
    for (std::size_t i = 0; i < r.steps.size(); ++i) {
        std::cout << "  " << (i + 1) << ". [" << r.steps[i].type << "] "
                  << r.steps[i].message << "\n";
    }
}

bool handleTopologyEditor(Network& net) {
    while (true) {
        printTopology(net);
        std::cout << "\n[Topology Editor]\n"
                  << "  1. Add Router\n"
                  << "  2. Rename Router\n"
                  << "  3. Toggle Router Active/Inactive\n"
                  << "  4. Remove Router\n"
                  << "  5. Add Link\n"
                  << "  6. Edit Link (cost / active / bidirectional)\n"
                  << "  7. Remove Link\n"
                  << "  8. Reset to 7-Router Sample\n"
                  << "  9. Load 3-Router Legacy Preset\n"
                  << " 10. Clear Topology (Empty)\n"
                  << "  0. Back to Main Menu\n";

        int sub = -1;
        bool valid = false;
        if (!readIntStrict("Select option: ", sub, valid)) {
            return false;
        }
        if (!valid) {
            std::cout << "  [Error] Invalid menu choice.\n";
            continue;
        }
        if (sub == 0) {
            return true;
        }

        if (sub == 1) {
            std::string name, ip;
            if (!readLineSafe("Router name: ", name)) return false;
            if (!readLineSafe("IP address (blank for auto): ", ip)) return false;
            OperationResult res = net.addRouter(name, ip);
            if (res.ok) {
                std::cout << "  Added router ID " << res.entityId << ".\n";
            } else {
                std::cout << "  [Error] " << res.error << "\n";
            }
        } else if (sub == 2) {
            int id = -1;
            bool ok = false;
            if (!readIntStrict("Router ID: ", id, ok)) return false;
            if (!ok) {
                std::cout << "  [Error] Invalid router ID.\n";
                continue;
            }
            std::string newName;
            if (!readLineSafe("New name: ", newName)) return false;
            OperationResult res = net.renameRouter(id, newName);
            std::cout << (res.ok ? "  Router renamed.\n" : ("  [Error] " + res.error + "\n"));
        } else if (sub == 3) {
            int id = -1;
            bool ok = false;
            if (!readIntStrict("Router ID: ", id, ok)) return false;
            if (!ok) {
                std::cout << "  [Error] Invalid router ID.\n";
                continue;
            }
            const Node* node = net.findRouter(id);
            if (!node) {
                std::cout << "  [Error] Router not found.\n";
                continue;
            }
            OperationResult res = net.updateRouter(
                id, std::nullopt, std::nullopt, !node->isActive(), std::nullopt, std::nullopt);
            std::cout << (res.ok ? "  Router state toggled.\n" : ("  [Error] " + res.error + "\n"));
        } else if (sub == 4) {
            int id = -1;
            bool ok = false;
            if (!readIntStrict("Router ID to remove: ", id, ok)) return false;
            if (!ok) {
                std::cout << "  [Error] Invalid router ID.\n";
                continue;
            }
            OperationResult res = net.removeRouter(id);
            std::cout << (res.ok ? "  Router and incident links removed.\n"
                                 : ("  [Error] " + res.error + "\n"));
        } else if (sub == 5) {
            int fromId = -1, toId = -1, cost = 0, bidir = 1;
            bool ok = false;
            if (!readIntStrict("From router ID: ", fromId, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid ID.\n"; continue; }
            if (!readIntStrict("To router ID: ", toId, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid ID.\n"; continue; }
            if (!readIntStrict("Cost (> 0): ", cost, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid cost.\n"; continue; }
            if (!readIntStrict("Bidirectional? (1=yes, 0=no): ", bidir, ok)) return false;
            if (!ok) bidir = 1;
            OperationResult res = net.addLink(fromId, toId, cost, bidir != 0, true);
            if (res.ok) {
                std::cout << "  Added link ID " << res.entityId << ".\n";
            } else {
                std::cout << "  [Error] " << res.error << "\n";
            }
        } else if (sub == 6) {
            int id = -1, cost = 0, act = 1, bidir = 1;
            bool ok = false;
            if (!readIntStrict("Link ID: ", id, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid ID.\n"; continue; }
            if (!readIntStrict("New cost (> 0): ", cost, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid cost.\n"; continue; }
            if (!readIntStrict("Active? (1=active, 0=cut): ", act, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid flag.\n"; continue; }
            if (!readIntStrict("Bidirectional? (1=yes, 0=no): ", bidir, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid flag.\n"; continue; }
            OperationResult res = net.editLink(id, cost, act != 0, bidir != 0);
            std::cout << (res.ok ? "  Link updated.\n" : ("  [Error] " + res.error + "\n"));
        } else if (sub == 7) {
            int id = -1;
            bool ok = false;
            if (!readIntStrict("Link ID to remove: ", id, ok)) return false;
            if (!ok) { std::cout << "  [Error] Invalid ID.\n"; continue; }
            OperationResult res = net.removeLink(id);
            std::cout << (res.ok ? "  Link removed.\n" : ("  [Error] " + res.error + "\n"));
        } else if (sub == 8) {
            net.resetToSampleTopology();
            std::cout << "  Reset to 7-router sample topology.\n";
        } else if (sub == 9) {
            net.loadPreset3Router();
            std::cout << "  Loaded 3-router legacy preset.\n";
        } else if (sub == 10) {
            net.clear();
            std::cout << "  Cleared network topology.\n";
        } else {
            std::cout << "  [Error] Unknown option.\n";
        }
    }
}

bool handleShortestPath(const Network& net, const PacketSimulator& sim) {
    printTopology(net);
    int src = -1, dst = -1;
    bool ok = false;
    if (!readIntStrict("Source router ID: ", src, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }
    if (!readIntStrict("Destination router ID: ", dst, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }

    std::string algoInput;
    if (!readLineSafe("Algorithm override (blank=default, dij, dv): ", algoInput)) return false;
    std::optional<AlgorithmType> overrideAlgo;
    if (!algoInput.empty()) {
        overrideAlgo = parseAlgorithmType(algoInput);
        if (!overrideAlgo.has_value()) {
            std::cout << "  [Error] Unknown algorithm '" << algoInput << "'.\n";
            return true;
        }
    }

    RouteResult res = sim.computeRoute(net, src, dst, overrideAlgo);
    printRouteResult(res);
    return true;
}

bool handleForwardingTables(const Network& net, const PacketSimulator& sim) {
    std::cout << "Enter router ID (-1 for all routers): ";
    int id = -1;
    bool ok = false;
    if (!readIntStrict("", id, ok)) return false;
    if (!ok) {
        std::cout << "  [Error] Invalid router ID.\n";
        return true;
    }

    std::vector<RouterForwardingTable> tables;
    if (id < 0) {
        tables = sim.getAllForwardingTables(net);
    } else {
        if (!net.hasRouter(id)) {
            std::cout << "  [Error] Router ID " << id << " not found.\n";
            return true;
        }
        tables.push_back(sim.getForwardingTable(net, id));
    }

    std::cout << "\nAlgorithm: " << algorithmDisplayName(sim.getDefaultAlgorithm()) << "\n";
    for (const RouterForwardingTable& t : tables) {
        std::cout << "\nForwarding Table for [" << t.routerId << "] " << t.routerName
                  << (t.routerActive ? "" : " (INACTIVE)") << ":\n";
        std::cout << "  " << std::left << std::setw(16) << "Destination"
                  << std::setw(16) << "Next Hop" << "Cost\n";
        for (const ForwardingEntry& e : t.entries) {
            std::cout << "  " << std::left << std::setw(16) << e.destinationName
                      << std::setw(16) << e.nextHopName
                      << (e.reachable ? std::to_string(e.cost) : "INF") << "\n";
        }
    }
    return true;
}

bool handleSimulatePacket(const Network& net, PacketSimulator& sim) {
    printTopology(net);
    int src = -1, dst = -1;
    bool ok = false;
    if (!readIntStrict("Source router ID: ", src, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }
    if (!readIntStrict("Destination router ID: ", dst, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }

    PacketRecord rec = sim.sendPacket(net, src, dst);
    std::cout << "\nPacket " << rec.id << " [" << rec.algorithmName << "] "
              << (rec.delivered ? "DELIVERED" : "FAILED") << "\n";
    if (rec.delivered) {
        std::cout << "  Total Cost: " << rec.totalCost << " | Hops: " << rec.hops.size() << "\n";
        for (const PacketHop& h : rec.hops) {
            const Node* fromN = net.findRouter(h.fromId);
            const Node* toN = net.findRouter(h.toId);
            std::cout << "    " << (fromN ? fromN->getName() : std::to_string(h.fromId))
                      << " -> " << (toN ? toN->getName() : std::to_string(h.toId))
                      << " (Link #" << h.edgeId << ", cost " << h.cost << ") [" << h.status
                      << "]\n";
        }
    } else {
        std::cout << "  Failure Reason: " << rec.failureReason << "\n";
    }
    return true;
}

bool handleCompareAlgorithms(const Network& net, const PacketSimulator& sim) {
    int src = -1, dst = -1;
    bool ok = false;
    if (!readIntStrict("Source router ID: ", src, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }
    if (!readIntStrict("Destination router ID: ", dst, ok)) return false;
    if (!ok) { std::cout << "  [Error] Invalid ID.\n"; return true; }

    AlgorithmComparison cmp = sim.compareAlgorithms(net, src, dst);
    std::cout << "\n=== Algorithm Comparison (" << src << " -> " << dst << ") ===\n";
    std::cout << "Optimal Match: " << (cmp.optimalMatch ? "YES" : "NO") << "\n";
    printRouteResult(cmp.dijkstra);
    printRouteResult(cmp.distanceVector);
    return true;
}

bool handleSwitchAlgorithm(PacketSimulator& sim) {
    std::cout << "\nCurrent Default Algorithm: "
              << algorithmDisplayName(sim.getDefaultAlgorithm()) << "\n"
              << "  1. Dijkstra (Link-State)\n"
              << "  2. Distance Vector (Bellman-Ford)\n";
    int choice = 0;
    bool ok = false;
    if (!readIntStrict("Choose default algorithm: ", choice, ok)) return false;
    if (!ok || (choice != 1 && choice != 2)) {
        std::cout << "  [Error] Invalid selection.\n";
        return true;
    }
    sim.setDefaultAlgorithm(choice == 1 ? AlgorithmType::DIJKSTRA
                                        : AlgorithmType::DISTANCE_VECTOR);
    std::cout << "  Switched default algorithm to: "
              << algorithmDisplayName(sim.getDefaultAlgorithm()) << "\n";
    return true;
}

void handleOopReference() {
    OopReferenceData data = OopReference::getReferenceData();
    std::cout << "\n=== 5 OOP Pillars ===\n";
    for (const OopPillarInfo& p : data.pillars) {
        std::cout << "\n" << p.title << "\n"
                  << "  Description: " << p.description << "\n"
                  << "  Example    : " << p.codeExample << "\n";
    }
    std::cout << "\n=== 8 Core OOP Classes ===\n";
    for (const OopClassInfo& c : data.classes) {
        std::cout << "  - " << c.name << (c.isAbstract ? " (abstract)" : "") << ": "
                  << c.role << "\n";
    }
    std::cout << "\n=== Viva Q&A ===\n";
    for (std::size_t i = 0; i < data.vivaQuestions.size(); ++i) {
        std::cout << "  Q" << (i + 1) << ": " << data.vivaQuestions[i].question << "\n"
                  << "  A" << (i + 1) << ": " << data.vivaQuestions[i].answer << "\n\n";
    }
}

bool handleSaveLoad(Network& net) {
    std::cout << "\n[Save & Load Network]\n"
              << "  1. Print Export Config String\n"
              << "  2. Save to File (.net)\n"
              << "  3. Load from File (.net)\n"
              << "  0. Back\n";
    int choice = 0;
    bool ok = false;
    if (!readIntStrict("Select option: ", choice, ok)) return false;
    if (!ok || choice == 0) return true;

    if (choice == 1) {
        std::cout << "\n" << net.saveToConfigString() << "\n";
    } else if (choice == 2) {
        std::string path;
        if (!readLineSafe("File path to save: ", path)) return false;
        OperationResult res = net.saveToFile(path);
        std::cout << (res.ok ? "  Saved network to file.\n" : ("  [Error] " + res.error + "\n"));
    } else if (choice == 3) {
        std::string path;
        if (!readLineSafe("File path to load: ", path)) return false;
        OperationResult res = net.loadFromFile(path);
        std::cout << (res.ok ? "  Loaded network from file.\n" : ("  [Error] " + res.error + "\n"));
    } else {
        std::cout << "  [Error] Invalid option.\n";
    }
    return true;
}

bool handlePacketHistory(const Network& net, PacketSimulator& sim) {
    PacketStats stats = sim.getStats();
    std::cout << "\n=== Packet History (Sent: " << stats.packetsSent
              << ", Delivered: " << stats.packetsDelivered
              << ", Failed: " << stats.packetsFailed << ") ===\n";
    std::vector<PacketRecord> history = sim.getHistory();
    if (history.empty()) {
        std::cout << "  No packets sent yet.\n";
        return true;
    }
    for (const PacketRecord& p : history) {
        std::cout << "  " << p.id << " | " << p.sourceId << " -> " << p.targetId
                  << " | " << p.algorithmName << " | "
                  << (p.delivered ? ("DELIVERED (cost " + std::to_string(p.totalCost) + ")")
                                  : ("FAILED: " + p.failureReason))
                  << (p.retriedFrom.empty() ? "" : (" [retry of " + p.retriedFrom + "]"))
                  << "\n";
    }

    std::string retryId;
    if (!readLineSafe("Enter Packet ID to retry (or blank to return): ", retryId)) return false;
    if (!retryId.empty()) {
        PacketRecord res = sim.retryPacket(net, retryId);
        if (!res.found) {
            std::cout << "  [Error] " << res.failureReason << "\n";
        } else {
            std::cout << "  Retried as " << res.id << ": "
                      << (res.delivered ? ("DELIVERED (cost " + std::to_string(res.totalCost) + ")")
                                        : ("FAILED: " + res.failureReason))
                      << "\n";
        }
    }
    return true;
}

}  // namespace

int main() {
    Network net(true);
    PacketSimulator sim(AlgorithmType::DIJKSTRA);

    std::cout << "==============================================\n"
              << "     PACKET ROUTING SIMULATOR (C++17 CLI)     \n"
              << "==============================================\n";

    while (true) {
        NetworkStats ns = net.getStats();
        PacketStats ps = sim.getStats();
        std::cout << "\n[Active Algorithm: " << algorithmDisplayName(sim.getDefaultAlgorithm())
                  << " | Routers: " << ns.activeRouters << "/" << ns.routerCount
                  << " | Links: " << ns.activeLinks << "/" << ns.linkCount
                  << " | Packets: " << ps.packetsDelivered << "/" << ps.packetsSent << "]\n"
                  << "  1. Network Configuration & Topology Editor\n"
                  << "  2. Calculate & Trace Shortest Path\n"
                  << "  3. Inspect Forwarding Tables\n"
                  << "  4. Simulate Packet Movement\n"
                  << "  5. Compare Dijkstra vs Distance Vector\n"
                  << "  6. Switch Default Algorithm\n"
                  << "  7. OOP Architecture & Viva Reference\n"
                  << "  8. Save & Load Networks\n"
                  << "  9. Packet History & Retry\n"
                  << "  0. Exit\n";

        int choice = -1;
        bool valid = false;
        if (!readIntStrict("Select option: ", choice, valid)) {
            std::cout << "\nEOF received. Exiting.\n";
            break;
        }
        if (!valid) {
            std::cout << "  [Error] Please enter a menu number (0-9).\n";
            continue;
        }

        bool cont = true;
        switch (choice) {
            case 1:
                cont = handleTopologyEditor(net);
                break;
            case 2:
                cont = handleShortestPath(net, sim);
                break;
            case 3:
                cont = handleForwardingTables(net, sim);
                break;
            case 4:
                cont = handleSimulatePacket(net, sim);
                break;
            case 5:
                cont = handleCompareAlgorithms(net, sim);
                break;
            case 6:
                cont = handleSwitchAlgorithm(sim);
                break;
            case 7:
                handleOopReference();
                break;
            case 8:
                cont = handleSaveLoad(net);
                break;
            case 9:
                cont = handlePacketHistory(net, sim);
                break;
            case 0:
                std::cout << "Goodbye.\n";
                return 0;
            default:
                std::cout << "  [Error] Unknown option " << choice << ".\n";
                break;
        }
        if (!cont) {
            std::cout << "\nEOF received. Exiting.\n";
            break;
        }
    }

    return 0;
}
