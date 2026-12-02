#include <iostream>
#include "router.h"
#include "link.h"

using namespace std;

// Router constructor
Router::Router(string id, string ip)
{
    routerId = id;
    ipAddress = ip;
    active = true;
}

// Router functions
string Router::getRouterId()
{
    return routerId;
}

string Router::getIpAddress()
{
    return ipAddress;
}

void Router::activate()
{
    active = true;
}

void Router::deactivate()
{
    active = false;
}

bool Router::isActive()
{
    return active;
}

// Link constructor
Link::Link(Router* r1, Router* r2, int linkCost)
{
    routerA = r1;
    routerB = r2;
    cost = linkCost;
}

// Link functions
Router* Link::getRouterA()
{
    return routerA;
}

Router* Link::getRouterB()
{
    return routerB;
}

int Link::getCost()
{
    return cost;
}

void Link::displayLink()
{
    cout << routerA->getRouterId()
         << " <---- Cost: " << cost << " ----> "
         << routerB->getRouterId() << endl;
}


int main()
{
    cout << "       PACKET ROUTING SIMULATOR       " << endl;

    // Creating routers
    Router r1("R1", "192.168.1.1");
    Router r2("R2", "192.168.1.2");
    Router r3("R3", "192.168.1.3");

    cout << "\nRouters created successfully.\n" << endl;

    // Creating links
    Link link1(&r1, &r2, 5);
    Link link2(&r2, &r3, 2);
    Link link3(&r1, &r3, 8);

    cout << "Links created successfully.\n" << endl;

    // Displaying router information
    cout << " ROUTERS " << endl;

    cout << "Router: " << r1.getRouterId()
         << " | IP: " << r1.getIpAddress() << endl;

    cout << "Router: " << r2.getRouterId()
         << " | IP: " << r2.getIpAddress() << endl;

    cout << "Router: " << r3.getRouterId()
         << " | IP: " << r3.getIpAddress() << endl;

    // Displaying links
    cout << "\n NETWORK LINKS " << endl;

    link1.displayLink();
    link2.displayLink();
    link3.displayLink();

    return 0;
}