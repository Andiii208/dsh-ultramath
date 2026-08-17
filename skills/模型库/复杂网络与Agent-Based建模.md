---
name: 复杂网络与Agent-Based建模
description: 网络分析、传播模型、Agent-Based仿真 — 社交网络/流行病/群体行为建模
---

# 模型库 — 复杂网络与 Agent-Based 建模

## 适用场景
- 社交网络分析、信息传播、流行病扩散
- 交通网络、供应链网络、电力网络
- 群体行为仿真、城市规划、生态系统
- 核心特征：个体间有交互关系，整体行为不能简单加总

## 方法速查

| 方法 | 适用 | 工具 | 何时选用 |
|------|------|------|---------|
| 图论基础分析 | 网络结构特征 | NetworkX | 任何网络问题 |
| 中心性分析 | 关键节点识别 | NetworkX | 找最重要的人/节点 |
| 社区发现 | 网络聚类 | Louvain/CDLIB | 发现子群体 |
| SIR/SEIR 传播 | 流行病/信息扩散 | scipy.integrate | 宏观传播趋势 |
| Agent-Based Model | 个体异质行为 | Mesa | 微观行为涌现 |

## 代码模板

### NetworkX 基础分析
```python
# 依赖: networkx, matplotlib
import networkx as nx
import numpy as np
import matplotlib.pyplot as plt

np.random.seed(42)

# 构建网络
G = nx.Graph()
G.add_weighted_edges_from([
    (0, 1, 2), (0, 2, 5), (1, 2, 1), (1, 3, 3),
    (2, 4, 4), (3, 4, 2), (3, 5, 6), (4, 5, 1)
])

# 基本统计
print(f"节点数: {G.number_of_nodes()}, 边数: {G.number_of_edges()}")
print(f"平均度: {sum(dict(G.degree()).values()) / G.number_of_nodes():.2f}")
print(f"聚类系数: {nx.average_clustering(G):.4f}")
print(f"平均路径长度: {nx.average_shortest_path_length(G):.4f}")

# 中心性分析
degree_cent = nx.degree_centrality(G)
between_cent = nx.betweenness_centrality(G)
closeness_cent = nx.closeness_centrality(G)
pagerank = nx.pagerank(G)

print("\n节点中心性:")
for node in sorted(G.nodes()):
    print(f"  节点{node}: 度={degree_cent[node]:.3f}, "
          f"介数={between_cent[node]:.3f}, "
          f"PageRank={pagerank[node]:.3f}")

# 可视化
pos = nx.spring_layout(G, seed=42)
node_sizes = [pagerank[n] * 5000 for n in G.nodes()]
nx.draw(G, pos, node_size=node_sizes, node_color='#4477AA',
        with_labels=True, font_color='white', font_weight='bold')
nx.draw_networkx_edge_labels(G, pos,
    edge_labels=nx.get_edge_attributes(G, 'weight'), font_size=8)
plt.savefig('网络分析.png', dpi=300, bbox_inches='tight')
```

### 社区发现（Louvain）
```python
# 依赖: networkx, python-louvain
import community as community_louvain

partition = community_louvain.best_partition(G, random_state=42)
n_communities = len(set(partition.values()))
print(f"发现 {n_communities} 个社区")
modularity = community_louvain.modularity(partition, G)
print(f"模块度 Q = {modularity:.4f}")

# 社区着色可视化
cmap = plt.cm.Set2
colors = [cmap(partition[n] / n_communities) for n in G.nodes()]
nx.draw(G, pos, node_color=colors, with_labels=True, node_size=400)
plt.savefig('社区发现.png', dpi=300, bbox_inches='tight')
```

### SIR 传播模型
```python
# 依赖: scipy, numpy
import numpy as np
from scipy.integrate import solve_ivp
import matplotlib.pyplot as plt

def sir_model(t, y, beta, gamma):
    """SIR 模型: S→I→R
    beta: 传播率, gamma: 恢复率
    R0 = beta / gamma (基本再生数)
    """
    S, I, R = y
    N = S + I + R
    dSdt = -beta * S * I / N
    dIdt = beta * S * I / N - gamma * I
    dRdt = gamma * I
    return [dSdt, dIdt, dRdt]

# 参数
beta = 0.3    # 传播率
gamma = 0.1   # 恢复率
R0 = beta / gamma
print(f"基本再生数 R0 = {R0:.2f}")

# 初始条件
N = 10000
I0 = 10
y0 = [N - I0, I0, 0]

sol = solve_ivp(sir_model, [0, 200], y0, args=(beta, gamma),
                dense_output=True, max_step=0.1)
t = np.linspace(0, 200, 1000)
S, I, R = sol.sol(t)

print(f"感染峰值: {I.max():.0f}人 (第{t[I.argmax()]:.0f}天)")
print(f"最终感染: {R[-1]:.0f}人 ({R[-1]/N*100:.1f}%)")
```

### SEIR 扩展模型
```python
def seir_model(t, y, beta, sigma, gamma):
    """SEIR: S→E→I→R (含潜伏期)
    sigma: 潜伏期转化率 (1/潜伏天数)
    """
    S, E, I, R = y
    N = S + E + I + R
    dSdt = -beta * S * I / N
    dEdt = beta * S * I / N - sigma * E
    dIdt = sigma * E - gamma * I
    dRdt = gamma * I
    return [dSdt, dEdt, dIdt, dRdt]
```

### Agent-Based Model（Mesa 框架）
```python
# 依赖: mesa
from mesa import Agent, Model
from mesa.time import RandomActivation
from mesa.space import MultiGrid
from mesa.datacollection import DataCollector

class SchellingAgent(Agent):
    """Schelling 隔离模型 Agent"""
    def __init__(self, unique_id, model, agent_type):
        super().__init__(unique_id, model)
        self.type = agent_type
        self.happy = False

    def step(self):
        neighbors = self.model.grid.get_neighbors(
            self.pos, moore=True)
        similar = sum(1 for n in neighbors if n.type == self.type)
        self.happy = similar >= self.model.homophily
        if not self.happy:
            self.model.grid.move_to_empty(self)

class SchellingModel(Model):
    def __init__(self, width=20, height=20, n_types=2,
                 homophily=3, density=0.8):
        self.grid = MultiGrid(width, height, torus=True)
        self.schedule = RandomActivation(self)
        self.homophily = homophily

        for i in range(int(width * height * density)):
            agent = SchellingAgent(i, self, i % n_types)
            x = self.random.randrange(width)
            y = self.random.randrange(height)
            self.grid.place_agent(agent, (x, y))
            self.schedule.add(agent)

        self.datacollector = DataCollector(
            model_reporters={"Happy": lambda m:
                sum(1 for a in m.schedule.agents if a.happy) /
                m.schedule.get_agent_count()})

    def step(self):
        self.schedule.step()
        self.datacollector.collect(self)

# 运行仿真
model = SchellingModel(homophily=3)
for _ in range(100):
    model.step()
results = model.datacollector.get_model_vars_dataframe()
print(f"最终满意度: {results['Happy'].iloc[-1]:.2%}")
```

## 网络可视化标准代码
```python
def plot_network(G, pos=None, node_attr=None, title=''):
    """标准化网络可视化"""
    if pos is None:
        pos = nx.spring_layout(G, seed=42)
    fig, ax = plt.subplots(figsize=(10, 8))
    node_sizes = [G.degree(n) * 100 + 200 for n in G.nodes()]
    if node_attr:
        colors = [node_attr[n] for n in G.nodes()]
    else:
        colors = '#4477AA'
    nx.draw(G, pos, ax=ax, node_size=node_sizes, node_color=colors,
            with_labels=True, font_size=8, font_color='white',
            cmap=plt.cm.viridis, edge_color='#CCCCCC', width=0.8)
    ax.set_title(title, fontsize=14)
    return fig
```

## 常见坑
- 网络规模 > 10000 节点时 spring_layout 极慢 → 用 kamada_kawai 或 spectral_layout
- SIR 模型 R0 < 1 时流行病不会爆发 → 必须计算并讨论
- ABM 结果有随机性 → 多次运行取平均 + 置信区间
- 社区发现的模块度分辨率限制 → 小社区可能被合并

## 论文写作要点
- 必须画网络结构图（节点+边+权重/属性着色）
- 传播模型必须计算 R0 并讨论阈值
- ABM 必须报告多次运行的统计量（均值±标准差）
- 网络统计量（平均度/聚类系数/直径）写入正文
