.PHONY: diagrams
diagrams:
	plantuml -tsvg docs/c4/architecture.puml docs/erd/accounting.puml
