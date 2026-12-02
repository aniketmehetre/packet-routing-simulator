#ifndef LINK_H
#define LINK_H

#include "router.h"

class Link
{
private:
    Router* routerA;
    Router* routerB;
    int cost;

public:
    Link(Router* r1, Router* r2, int linkCost);

    Router* getRouterA();
    Router* getRouterB();

    int getCost();

    void displayLink();
};

#endif