"""
Структура модуля:
    * models.py             — графовая модель коммуникаций (узлы, направленные
                              рёбра, веса);
    * metrics.py            — расчёт SNA-метрик (центральность, betweenness,
                              плотность и др.);
    * isolation_detector.py — алгоритм выявления коммуникативной изоляции с
                              учётом направленности и временных
                              характеристик;
    * synthetic_generator.py— генератор синтетических датасетов;
    * dataset.py            — загрузка/экспорт логов переписки (CSV);
    * visualize.py          — визуализация графа и результатов;
    * run_research.py       — сценарий проведения эксперимента.
"""

__version__ = "1.0.0"

from .models import CommunicationEdge, CommunicationGraph, MessageRecord
from .metrics import NodeMetrics, compute_global_metrics, compute_node_metrics
from .isolation_detector import (
    IsolationAssessment,
    IsolationConfig,
    detect_isolated_users,
)
from .synthetic_generator import generate_synthetic_dataset
from .dataset import load_messages_csv, save_messages_csv

__all__ = [
    "CommunicationEdge",
    "CommunicationGraph",
    "MessageRecord",
    "NodeMetrics",
    "compute_global_metrics",
    "compute_node_metrics",
    "IsolationAssessment",
    "IsolationConfig",
    "detect_isolated_users",
    "generate_synthetic_dataset",
    "load_messages_csv",
    "save_messages_csv",
]
