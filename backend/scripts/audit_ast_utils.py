"""
audit_ast_utils.py - Utilidades de Análisis Estático AST para Auditoría de Inmutabilidad
"""
import ast
from pathlib import Path
from typing import List, Dict, Any, Tuple


class FunctionPurityVisitor(ast.NodeVisitor):
    """
    Analiza la pureza de una función:
    - Sentencias 'global' o 'nonlocal'
    - Modificaciones in-place sobre argumentos de la función
    - Retorno de objetos
    """
    def __init__(self, func_node: ast.FunctionDef | ast.AsyncFunctionDef):
        self.func_name = func_node.name
        self.line_number = func_node.lineno
        self.args = [arg.arg for arg in func_node.args.args]
        self.has_global = False
        self.global_vars: List[str] = []
        self.in_place_mutations: List[Tuple[int, str, str]] = [] # (line, arg_name, method)
        self.un_injected_io: List[Tuple[int, str]] = []

    def visit_Global(self, node: ast.Global):
        self.has_global = True
        self.global_vars.extend(node.names)
        self.generic_visit(node)

    def visit_Nonlocal(self, node: ast.Nonlocal):
        self.has_global = True
        self.global_vars.extend(node.names)
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call):
        # Detección de .append(), .extend(), .update(), .pop() sobre argumentos
        if isinstance(node.func, ast.Attribute):
            method_name = node.func.attr
            if method_name in ["append", "extend", "update", "pop", "insert", "remove", "clear"]:
                # Verificar si el objeto invocado es un argumento
                if isinstance(node.func.value, ast.Name) and node.func.value.id in self.args:
                    self.in_place_mutations.append(
                        (node.lineno, node.func.value.id, method_name)
                    )
        self.generic_visit(node)

    def visit_Subscript(self, node: ast.Subscript):
        # Detección de mutación por clave: arg[k] = v (manejado en visit_Assign)
        self.generic_visit(node)

    def visit_Assign(self, node: ast.Assign):
        for target in node.targets:
            if isinstance(target, ast.Subscript):
                if isinstance(target.value, ast.Name) and target.value.id in self.args:
                    self.in_place_mutations.append(
                        (node.lineno, target.value.id, "__setitem__")
                    )
        self.generic_visit(node)


class PydanticModelVisitor(ast.NodeVisitor):
    """
    Inspecciona clases Pydantic para verificar si tienen frozen=True y extra='forbid'
    """
    def __init__(self):
        self.models: Dict[str, Dict[str, Any]] = {}

    def visit_ClassDef(self, node: ast.ClassDef):
        is_pydantic = False
        for base in node.bases:
            if isinstance(base, ast.Name) and ("BaseModel" in base.id or "BaseSettings" in base.id):
                is_pydantic = True
            elif isinstance(base, ast.Attribute) and ("BaseModel" in base.attr or "BaseSettings" in base.attr):
                is_pydantic = True

        if is_pydantic:
            has_frozen = False
            has_extra_forbid = False

            # Buscar model_config = ConfigDict(...) o class Config:
            for item in node.body:
                if isinstance(item, ast.Assign):
                    for target in item.targets:
                        if isinstance(target, ast.Name) and target.id == "model_config":
                            if isinstance(item.value, ast.Call):
                                for kw in item.value.keywords:
                                    if kw.arg == "frozen" and isinstance(kw.value, ast.Constant) and kw.value.value is True:
                                        has_frozen = True
                                    if kw.arg == "extra" and isinstance(kw.value, ast.Constant) and kw.value.value == "forbid":
                                        has_extra_forbid = True
                elif isinstance(item, ast.ClassDef) and item.name == "Config":
                    for config_item in item.body:
                        if isinstance(config_item, ast.Assign):
                            for target in config_item.targets:
                                if isinstance(target, ast.Name) and target.id == "frozen":
                                    if isinstance(config_item.value, ast.Constant) and config_item.value.value is True:
                                        has_frozen = True

            self.models[node.name] = {
                "line": node.lineno,
                "frozen": has_frozen,
                "extra_forbid": has_extra_forbid,
            }

        self.generic_visit(node)


def analyze_python_file(file_path: Path) -> Dict[str, Any]:
    if not file_path.exists():
        return {}
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        source = f.read()
    try:
        tree = ast.parse(source, filename=str(file_path))
    except Exception as e:
        return {"error": str(e)}

    # Analizar modelos Pydantic
    pydantic_visitor = PydanticModelVisitor()
    pydantic_visitor.visit(tree)

    # Analizar funciones
    functions = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            visitor = FunctionPurityVisitor(node)
            visitor.visit(node)
            functions.append({
                "name": visitor.func_name,
                "line": visitor.line_number,
                "has_global": visitor.has_global,
                "global_vars": visitor.global_vars,
                "in_place_mutations": visitor.in_place_mutations,
            })

    return {
        "models": pydantic_visitor.models,
        "functions": functions,
    }
