CXX := g++
CXXFLAGS := -std=c++17 -Wall -Wextra -Wpedantic -O2 -Icpp/include -isystem cpp/third_party -MMD -MP
LDFLAGS := -pthread

BUILD_DIR := build
OBJ_DIR := $(BUILD_DIR)/obj

ENGINE_SRCS := $(wildcard cpp/src/engine/*.cpp)
ENGINE_OBJS := $(patsubst cpp/src/engine/%.cpp,$(OBJ_DIR)/engine/%.o,$(ENGINE_SRCS))

API_SRCS := $(wildcard cpp/src/api/*.cpp)
API_OBJS := $(patsubst cpp/src/api/%.cpp,$(OBJ_DIR)/api/%.o,$(API_SRCS))

SERVER_BIN := $(BUILD_DIR)/routing_server
CLI_BIN := $(BUILD_DIR)/routing_cli
TEST_BIN := $(BUILD_DIR)/test_engine
LEGACY_BIN := $(BUILD_DIR)/legacy_cli

ALL_DEPS := $(ENGINE_OBJS:.o=.d) $(API_OBJS:.o=.d) \
            $(OBJ_DIR)/server_main.d $(OBJ_DIR)/cli_main.d $(OBJ_DIR)/test_engine.d

.PHONY: all server cli test legacy run clean

all: $(SERVER_BIN) $(CLI_BIN) $(TEST_BIN) $(LEGACY_BIN)

server: $(SERVER_BIN)
cli: $(CLI_BIN)
legacy: $(LEGACY_BIN)

test: $(TEST_BIN)
	./$(TEST_BIN)

run: $(SERVER_BIN)
	./$(SERVER_BIN)

$(SERVER_BIN): $(OBJ_DIR)/server_main.o $(API_OBJS) $(ENGINE_OBJS)
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) $^ -o $@ $(LDFLAGS)

$(CLI_BIN): $(OBJ_DIR)/cli_main.o $(ENGINE_OBJS)
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) $^ -o $@

$(TEST_BIN): $(OBJ_DIR)/test_engine.o $(ENGINE_OBJS)
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) $^ -o $@

$(LEGACY_BIN): OOPS\ CP/main.cpp
	@mkdir -p $(dir $@)
	$(CXX) -std=c++17 -Wall -Wextra -O2 "$<" -o $@

$(OBJ_DIR)/engine/%.o: cpp/src/engine/%.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(OBJ_DIR)/api/%.o: cpp/src/api/%.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(OBJ_DIR)/server_main.o: cpp/src/server_main.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(OBJ_DIR)/cli_main.o: cpp/src/cli_main.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(OBJ_DIR)/test_engine.o: cpp/tests/test_engine.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

clean:
	rm -rf $(BUILD_DIR)

-include $(ALL_DEPS)
