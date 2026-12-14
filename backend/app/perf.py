"""Performance monitoring stub. Records performance metrics for database and operations."""

import logging

log = logging.getLogger("shs.perf")


def record(operation: str, component: str, time_ms: float, metadata: dict = None) -> None:
    """Record a performance metric.
    
    Args:
        operation: Name of the operation (e.g., 'query', 'get_member_by_id')
        component: Component name (e.g., 'database')
        time_ms: Time in milliseconds
        metadata: Optional metadata dict
    """
    if metadata is None:
        metadata = {}
    
    # Log slow operations (> 100ms)
    if time_ms > 100:
        log.warning(f"{operation}({component}) took {time_ms:.1f}ms with metadata={metadata}")
    else:
        log.debug(f"{operation}({component}) took {time_ms:.1f}ms")


def get_report() -> dict:
    """Return performance metrics report (stub)."""
    return {
        "operations": [],
        "summary": "Performance monitoring active"
    }
