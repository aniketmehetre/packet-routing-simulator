#ifndef ROUTER_H
#define ROUTER_H

#include <string>

using namespace std;

class Router
{
private:
    string routerId;
    string ipAddress;
    bool active;

public:
    Router(string id, string ip);

    string getRouterId();
    string getIpAddress();

    void activate();
    void deactivate();

    bool isActive();
};

#endif