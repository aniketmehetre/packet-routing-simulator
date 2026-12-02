#include "engine/network.hpp"

#include <algorithm>
#include <cctype>
#include <fstream>
#include <iomanip>
#include <limits>
#include <sstream>
#include <unordered_set>

namespace engine {

namespace {

std::string escapeToken(const std::string& input) {
    std::string out;
    out.reserve(input.size());
    for (char ch : input) {
        if (ch == '\\') {
            out += "\\\\";
        } else if (ch == ' ') {
            out += "\\s";
        } else if (ch == '\t') {
            out += "\\t";
        } else if (ch == '\n') {
            out += "\\n";
        } else if (ch == '\r') {
            out += "\\r";
        } else {
            out.push_back(ch);
        }
    }
    return out;
}

bool unescapeToken(const std::string& input, std::string& out) {
    out.clear();
    out.reserve(input.size());
    for (std::size_t i = 0; i < input.size(); ++i) {
        if (input[i] == '\\') {
            if (i + 1 >= input.size()) {
                return false;
            }
            char next = input[++i];
            if (next == '\\') {
                out.push_back('\\');
            } else if (next == 's') {
                out.push_back(' ');
            } else if (next == 't') {
                out.push_back('\t');
            } else if (next == 'n') {
                out.push_back('\n');
            } else if (next == 'r') {
                out.push_back('\r');
            } else {
                return false;
            }
        } else {
            out.push_back(input[i]);
        }
    }
    return true;
}

}  // namespace

Network::Network(bool loadSample) {
    if (loadSample) {
        resetToSampleTopology();
    }
}

void Network::rebuildIndices() {
    routerIndexById_.clear();
    for (std::size_t i = 0; i < routers_.size(); ++i) {
        routerIndexById_[routers_[i].getId()] = i;
    }
    linkIndexById_.clear();
    for (std::size_t i = 0; i < links_.size(); ++i) {
        linkIndexById_[links_[i].getId()] = i;
    }
}

std::string Network::trim(const std::string& input) {
    std::size_t start = 0;
    while (start < input.size() && std::isspace(static_cast<unsigned char>(input[start]))) {
        ++start;
    }
    std::size_t end = input.size();
    while (end > start && std::isspace(static_cast<unsigned char>(input[end - 1]))) {
        --end;
    }
    return input.substr(start, end - start);
}

bool Network::isValidIpFormat(const std::string& ip) {
    if (ip.empty()) {
        return false;
    }
    int octets = 0;
    std::size_t i = 0;
    while (i < ip.size()) {
        if (!std::isdigit(static_cast<unsigned char>(ip[i]))) {
            return false;
        }
        int val = 0;
        int digits = 0;
        if (ip[i] == '0' && i + 1 < ip.size() && std::isdigit(static_cast<unsigned char>(ip[i + 1]))) {
            return false;
        }
        while (i < ip.size() && std::isdigit(static_cast<unsigned char>(ip[i]))) {
            val = val * 10 + (ip[i] - '0');
            ++digits;
            if (digits > 3 || val > 255) {
                return false;
            }
            ++i;
        }
        ++octets;
        if (i < ip.size()) {
            if (ip[i] != '.' || octets >= 4) {
                return false;
            }
            ++i;
            if (i == ip.size()) {
                return false;
            }
        }
    }
    return octets == 4;
}

std::string Network::generateDefaultIp(int id) const {
    int second = (id / 250) % 256;
    int third = (id % 250) + 1;
    std::ostringstream oss;
    oss << "10." << second << "." << third << ".1";
    return oss.str();
}

void Network::clear() {
    routers_.clear();
    links_.clear();
    routerIndexById_.clear();
    linkIndexById_.clear();
    nextRouterId_ = 0;
    nextLinkId_ = 0;
}

void Network::resetToSampleTopology() {
    clear();

    // 7-router enterprise/metro sample topology matching README.md
    addRouter("Gateway", "10.0.1.1", true, 60.0, 205.0);
    addRouter("Core_East", "10.0.2.1", true, 200.0, 105.0);
    addRouter("Core_West", "10.0.3.1", true, 200.0, 305.0);
    addRouter("Agg_North", "10.0.4.1", true, 390.0, 105.0);
    addRouter("Agg_South", "10.0.5.1", true, 390.0, 305.0);
    addRouter("Endpoint_A", "10.0.6.1", true, 570.0, 125.0);
    addRouter("Endpoint_B", "10.0.7.1", true, 570.0, 285.0);

    // 9 weighted bidirectional links
    addLink(0, 1, 2, true, true);  // Gateway <-> Core_East (2)
    addLink(0, 2, 3, true, true);  // Gateway <-> Core_West (3)
    addLink(1, 3, 4, true, true);  // Core_East <-> Agg_North (4)
    addLink(1, 4, 1, true, true);  // Core_East <-> Agg_South (1)
    addLink(2, 3, 2, true, true);  // Core_West <-> Agg_North (2)
    addLink(2, 4, 6, true, true);  // Core_West <-> Agg_South (6)
    addLink(3, 5, 3, true, true);  // Agg_North <-> Endpoint_A (3)
    addLink(4, 6, 2, true, true);  // Agg_South <-> Endpoint_B (2)
    addLink(5, 6, 1, true, true);  // Endpoint_A <-> Endpoint_B (1)
}

void Network::loadPreset3Router() {
    clear();

    // Legacy 3-router preset matching OOPS CP/main.cpp
    addRouter("R1", "192.168.1.1", true, 120.0, 220.0);
    addRouter("R2", "192.168.1.2", true, 320.0, 110.0);
    addRouter("R3", "192.168.1.3", true, 520.0, 220.0);

    addLink(0, 1, 5, true, true);
    addLink(1, 2, 2, true, true);
    addLink(0, 2, 8, true, true);
}

OperationResult Network::addRouter(const std::string& name,
                                   const std::string& ipAddress,
                                   bool active,
                                   double x,
                                   double y) {
    std::string cleanName = trim(name);
    if (cleanName.empty()) {
        return OperationResult::failure("Router name cannot be empty.");
    }
    if (findRouterByName(cleanName) != nullptr) {
        return OperationResult::failure("A router named '" + cleanName + "' already exists.");
    }

    int id = nextRouterId_;
    std::string cleanIp = trim(ipAddress);
    if (cleanIp.empty()) {
        cleanIp = generateDefaultIp(id);
    } else if (!isValidIpFormat(cleanIp)) {
        return OperationResult::failure("Invalid IPv4 address '" + cleanIp +
                                        "' (expected format like 10.0.1.1).");
    }

    ++nextRouterId_;
    routers_.emplace_back(id, cleanName, cleanIp, active, x, y);
    routerIndexById_[id] = routers_.size() - 1;
    return OperationResult::success(id);
}

OperationResult Network::removeRouter(int id) {
    auto it = routerIndexById_.find(id);
    if (it == routerIndexById_.end()) {
        return OperationResult::failure("Router with ID " + std::to_string(id) + " not found.");
    }

    routers_.erase(routers_.begin() + static_cast<std::ptrdiff_t>(it->second));
    links_.erase(std::remove_if(links_.begin(),
                                links_.end(),
                                [id](const Edge& edge) {
                                    return edge.getFromId() == id || edge.getToId() == id;
                                }),
                 links_.end());
    rebuildIndices();
    return OperationResult::success(id);
}

OperationResult Network::renameRouter(int id, const std::string& newName) {
    return updateRouter(id, newName, std::nullopt, std::nullopt, std::nullopt, std::nullopt);
}

OperationResult Network::updateRouter(int id,
                                      const std::optional<std::string>& name,
                                      const std::optional<std::string>& ipAddress,
                                      const std::optional<bool>& active,
                                      const std::optional<double>& x,
                                      const std::optional<double>& y) {
    auto it = routerIndexById_.find(id);
    if (it == routerIndexById_.end()) {
        return OperationResult::failure("Router with ID " + std::to_string(id) + " not found.");
    }

    Node& target = routers_[it->second];

    std::string validatedName = target.getName();
    if (name.has_value()) {
        validatedName = trim(*name);
        if (validatedName.empty()) {
            return OperationResult::failure("Router name cannot be empty.");
        }
        const Node* existing = findRouterByName(validatedName);
        if (existing != nullptr && existing->getId() != id) {
            return OperationResult::failure("A router named '" + validatedName + "' already exists.");
        }
    }

    std::string validatedIp = target.getIpAddress();
    if (ipAddress.has_value()) {
        validatedIp = trim(*ipAddress);
        if (!isValidIpFormat(validatedIp)) {
            return OperationResult::failure("Invalid IPv4 address '" + validatedIp +
                                            "' (expected format like 10.0.1.1).");
        }
    }

    target.setName(validatedName);
    target.setIpAddress(validatedIp);
    if (active.has_value()) {
        target.setActive(*active);
    }
    if (x.has_value() || y.has_value()) {
        double nx = x.value_or(target.getX());
        double ny = y.value_or(target.getY());
        target.setPosition(nx, ny);
    }

    return OperationResult::success(id);
}

OperationResult Network::updateRouter(int id,
                                      const std::string& ipAddress,
                                      bool active,
                                      double x,
                                      double y) {
    return updateRouter(id, std::nullopt, ipAddress, active, x, y);
}

OperationResult Network::addLink(int fromId,
                                 int toId,
                                 int cost,
                                 bool bidirectional,
                                 bool active) {
    if (!hasRouter(fromId)) {
        return OperationResult::failure("Source router ID " + std::to_string(fromId) +
                                        " does not exist.");
    }
    if (!hasRouter(toId)) {
        return OperationResult::failure("Destination router ID " + std::to_string(toId) +
                                        " does not exist.");
    }
    if (fromId == toId) {
        return OperationResult::failure("Self-loop links are not allowed (fromId == toId).");
    }
    if (cost <= 0) {
        return OperationResult::failure("Link cost must be a positive integer (> 0).");
    }

    int id = nextLinkId_++;
    links_.emplace_back(id, fromId, toId, cost, bidirectional, active);
    linkIndexById_[id] = links_.size() - 1;
    return OperationResult::success(id);
}

OperationResult Network::editLink(int id,
                                  const std::optional<int>& cost,
                                  const std::optional<bool>& active,
                                  const std::optional<bool>& bidirectional) {
    auto it = linkIndexById_.find(id);
    if (it == linkIndexById_.end()) {
        return OperationResult::failure("Link with ID " + std::to_string(id) + " not found.");
    }
    if (cost.has_value() && *cost <= 0) {
        return OperationResult::failure("Link cost must be a positive integer (> 0).");
    }

    Edge& edge = links_[it->second];
    if (cost.has_value()) {
        edge.setCost(*cost);
    }
    if (active.has_value()) {
        edge.setActive(*active);
    }
    if (bidirectional.has_value()) {
        edge.setBidirectional(*bidirectional);
    }
    return OperationResult::success(id);
}

OperationResult Network::editLink(int id, int cost, bool active, bool bidirectional) {
    return editLink(id, std::optional<int>(cost), std::optional<bool>(active),
                    std::optional<bool>(bidirectional));
}

OperationResult Network::removeLink(int id) {
    auto it = linkIndexById_.find(id);
    if (it == linkIndexById_.end()) {
        return OperationResult::failure("Link with ID " + std::to_string(id) + " not found.");
    }

    links_.erase(links_.begin() + static_cast<std::ptrdiff_t>(it->second));
    rebuildIndices();
    return OperationResult::success(id);
}

const Node* Network::findRouter(int id) const {
    auto it = routerIndexById_.find(id);
    if (it == routerIndexById_.end()) {
        return nullptr;
    }
    return &routers_[it->second];
}

const Node* Network::findRouterByName(const std::string& name) const {
    std::string clean = trim(name);
    for (const Node& node : routers_) {
        if (node.getName() == clean) {
            return &node;
        }
    }
    return nullptr;
}

const Edge* Network::findLink(int id) const {
    auto it = linkIndexById_.find(id);
    if (it == linkIndexById_.end()) {
        return nullptr;
    }
    return &links_[it->second];
}

bool Network::hasRouter(int id) const {
    return routerIndexById_.find(id) != routerIndexById_.end();
}

bool Network::hasLink(int id) const {
    return linkIndexById_.find(id) != linkIndexById_.end();
}

std::vector<NeighborEdge> Network::getActiveNeighbors(int routerId) const {
    std::vector<NeighborEdge> neighbors;
    const Node* origin = findRouter(routerId);
    if (origin == nullptr || !origin->isActive()) {
        return neighbors;
    }

    for (const Edge& edge : links_) {
        if (!edge.isActive()) {
            continue;
        }
        if (edge.getFromId() == routerId) {
            const Node* peer = findRouter(edge.getToId());
            if (peer != nullptr && peer->isActive()) {
                neighbors.push_back(NeighborEdge{peer->getId(), edge.getCost(), edge.getId()});
            }
        } else if (edge.isBidirectional() && edge.getToId() == routerId) {
            const Node* peer = findRouter(edge.getFromId());
            if (peer != nullptr && peer->isActive()) {
                neighbors.push_back(NeighborEdge{peer->getId(), edge.getCost(), edge.getId()});
            }
        }
    }
    return neighbors;
}

const Edge* Network::findBestActiveEdge(int fromId, int toId) const {
    const Node* fromNode = findRouter(fromId);
    const Node* toNode = findRouter(toId);
    if (fromNode == nullptr || toNode == nullptr || !fromNode->isActive() || !toNode->isActive()) {
        return nullptr;
    }

    const Edge* best = nullptr;
    for (const Edge& edge : links_) {
        if (!edge.isActive()) {
            continue;
        }
        bool matches = (edge.getFromId() == fromId && edge.getToId() == toId) ||
                       (edge.isBidirectional() && edge.getFromId() == toId &&
                        edge.getToId() == fromId);
        if (matches) {
            if (best == nullptr || edge.getCost() < best->getCost() ||
                (edge.getCost() == best->getCost() && edge.getId() < best->getId())) {
                best = &edge;
            }
        }
    }
    return best;
}

NetworkStats Network::getStats() const {
    NetworkStats stats;
    stats.routerCount = static_cast<int>(routers_.size());
    stats.linkCount = static_cast<int>(links_.size());
    for (const Node& node : routers_) {
        if (node.isActive()) {
            ++stats.activeRouters;
        }
    }
    for (const Edge& edge : links_) {
        if (edge.isActive()) {
            ++stats.activeLinks;
        }
    }
    return stats;
}

std::string Network::saveToConfigString() const {
    std::ostringstream oss;
    oss << "FORMAT packet-sim-v1\n";
    oss << std::fixed << std::setprecision(4);
    for (const Node& node : routers_) {
        oss << "ROUTER " << node.getId() << ' ' << escapeToken(node.getName()) << ' '
            << escapeToken(node.getIpAddress()) << ' ' << (node.isActive() ? 1 : 0) << ' '
            << node.getX() << ' ' << node.getY() << '\n';
    }
    for (const Edge& edge : links_) {
        oss << "LINK " << edge.getId() << ' ' << edge.getFromId() << ' ' << edge.getToId() << ' '
            << edge.getCost() << ' ' << (edge.isBidirectional() ? 1 : 0) << ' '
            << (edge.isActive() ? 1 : 0) << '\n';
    }
    return oss.str();
}

OperationResult Network::loadFromConfigString(const std::string& content) {
    std::istringstream iss(content);
    std::string line;
    bool seenHeader = false;
    int lineNumber = 0;

    Network temp(false);
    std::unordered_set<int> seenRouterIds;
    std::unordered_set<std::string> seenRouterNames;
    std::unordered_set<int> seenLinkIds;
    int maxRouterId = -1;
    int maxLinkId = -1;

    while (std::getline(iss, line)) {
        ++lineNumber;
        std::string trimmed = trim(line);
        if (trimmed.empty() || trimmed[0] == '#') {
            continue;
        }

        std::istringstream lineStream(trimmed);
        std::string kind;
        lineStream >> kind;

        if (!seenHeader) {
            if (kind != "FORMAT") {
                return OperationResult::failure(
                    "Invalid config: expected 'FORMAT packet-sim-v1' on first line.");
            }
            std::string version;
            std::string extra;
            if (!(lineStream >> version) || version != "packet-sim-v1" || (lineStream >> extra)) {
                return OperationResult::failure(
                    "Unsupported config format (expected 'FORMAT packet-sim-v1').");
            }
            seenHeader = true;
            continue;
        }

        if (kind == "ROUTER") {
            int id = -1;
            std::string rawName;
            std::string rawIp;
            int activeInt = 1;
            double x = 0.0;
            double y = 0.0;
            std::string extra;
            if (!(lineStream >> id >> rawName >> rawIp >> activeInt >> x >> y) ||
                (lineStream >> extra)) {
                return OperationResult::failure("Malformed ROUTER entry on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (id < 0) {
                return OperationResult::failure("Invalid negative router ID on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (activeInt != 0 && activeInt != 1) {
                return OperationResult::failure("Invalid router active flag on line " +
                                                std::to_string(lineNumber) + ".");
            }
            std::string name;
            std::string ip;
            if (!unescapeToken(rawName, name) || !unescapeToken(rawIp, ip)) {
                return OperationResult::failure("Invalid escape sequence in ROUTER on line " +
                                                std::to_string(lineNumber) + ".");
            }
            name = trim(name);
            ip = trim(ip);
            if (name.empty()) {
                return OperationResult::failure("Empty router name on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (!isValidIpFormat(ip)) {
                return OperationResult::failure("Invalid IPv4 address '" + ip + "' on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (!seenRouterIds.insert(id).second) {
                return OperationResult::failure("Duplicate router ID " + std::to_string(id) +
                                                " on line " + std::to_string(lineNumber) + ".");
            }
            if (!seenRouterNames.insert(name).second) {
                return OperationResult::failure("Duplicate router name '" + name + "' on line " +
                                                std::to_string(lineNumber) + ".");
            }

            temp.routers_.emplace_back(id, name, ip, activeInt == 1, x, y);
            maxRouterId = std::max(maxRouterId, id);
        } else if (kind == "LINK") {
            int id = -1;
            int fromId = -1;
            int toId = -1;
            int cost = 0;
            int bidirInt = 1;
            int activeInt = 1;
            std::string extra;
            if (!(lineStream >> id >> fromId >> toId >> cost >> bidirInt >> activeInt) ||
                (lineStream >> extra)) {
                return OperationResult::failure("Malformed LINK entry on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (id < 0) {
                return OperationResult::failure("Invalid negative link ID on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (!seenLinkIds.insert(id).second) {
                return OperationResult::failure("Duplicate link ID " + std::to_string(id) +
                                                " on line " + std::to_string(lineNumber) + ".");
            }
            if (seenRouterIds.find(fromId) == seenRouterIds.end() ||
                seenRouterIds.find(toId) == seenRouterIds.end()) {
                return OperationResult::failure(
                    "LINK references unknown router ID on line " + std::to_string(lineNumber) +
                    " (declare ROUTER lines before LINK lines).");
            }
            if (fromId == toId) {
                return OperationResult::failure("Self-loop LINK on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if (cost <= 0) {
                return OperationResult::failure("LINK cost must be > 0 on line " +
                                                std::to_string(lineNumber) + ".");
            }
            if ((bidirInt != 0 && bidirInt != 1) || (activeInt != 0 && activeInt != 1)) {
                return OperationResult::failure("Invalid LINK boolean flag on line " +
                                                std::to_string(lineNumber) + ".");
            }

            temp.links_.emplace_back(id, fromId, toId, cost, bidirInt == 1, activeInt == 1);
            maxLinkId = std::max(maxLinkId, id);
        } else {
            return OperationResult::failure("Unknown directive '" + kind + "' on line " +
                                            std::to_string(lineNumber) + ".");
        }
    }

    if (!seenHeader) {
        return OperationResult::failure("Empty configuration: missing 'FORMAT packet-sim-v1'.");
    }

    temp.nextRouterId_ = maxRouterId + 1;
    temp.nextLinkId_ = maxLinkId + 1;
    temp.rebuildIndices();
    *this = std::move(temp);
    return OperationResult::success();
}

OperationResult Network::saveToFile(const std::string& filePath) const {
    std::string cleanPath = trim(filePath);
    if (cleanPath.empty()) {
        return OperationResult::failure("File path cannot be empty.");
    }
    std::ofstream out(cleanPath, std::ios::out | std::ios::trunc);
    if (!out.is_open()) {
        return OperationResult::failure("Could not open file for writing: " + cleanPath);
    }
    out << saveToConfigString();
    if (!out.good()) {
        return OperationResult::failure("Failed while writing to file: " + cleanPath);
    }
    return OperationResult::success();
}

OperationResult Network::loadFromFile(const std::string& filePath) {
    std::string cleanPath = trim(filePath);
    if (cleanPath.empty()) {
        return OperationResult::failure("File path cannot be empty.");
    }
    std::ifstream in(cleanPath);
    if (!in.is_open()) {
        return OperationResult::failure("Could not open file for reading: " + cleanPath);
    }
    std::ostringstream buffer;
    buffer << in.rdbuf();
    return loadFromConfigString(buffer.str());
}

}  // namespace engine
