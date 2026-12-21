
import React, { useState, useEffect, useRef } from "react";
import "./App.css";

const initialData = {
  points: [],
  lines: [],
  polylines: [],
  rectangles: [],
  circles: [],
  polygons: [],
};

const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

const polygonArea = (vertices) => {
  let area = 0;
  for (let i = 0; i < vertices.length; i++) {
    const next = vertices[(i + 1) % vertices.length];
    area += vertices[i].x * next.y - next.x * vertices[i].y;
  }
  return Math.abs(area / 2);
};

const polygonPerimeter = (vertices) => {
  let total = 0;
  for (let i = 0; i < vertices.length; i++) {
    total += distance(vertices[i], vertices[(i + 1) % vertices.length]);
  }
  return total;
};

const format = (value) => Number(value.toFixed(2));

function App() {
  const [tool, setTool] = useState("Select");
  const [data, setData] = useState(initialData);
  const [startPoint, setStartPoint] = useState(null);
  const [currentShape, setCurrentShape] = useState([]);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [selectedObject, setSelectedObject] = useState(null);
  const [editValues, setEditValues] = useState({});
  const dragRef = useRef(null);

  const saveHistory = (newData) => {
    setHistory((old) => [...old, data]);
    setFuture([]);
    setData(newData);
  };

  const undo = () => {
    if (!history.length) return;

    const previous = history[history.length - 1];
    setFuture((old) => [data, ...old]);
    setHistory((old) => old.slice(0, -1));
    setData(previous);
    setSelectedObject(null);
    setStartPoint(null);
    setCurrentShape([]);
  };

  const redo = () => {
    if (!future.length) return;

    const next = future[0];
    setHistory((old) => [...old, data]);
    setFuture((old) => old.slice(1));
    setData(next);
    setSelectedObject(null);
    setStartPoint(null);
    setCurrentShape([]);
  };

  const getPosition = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x: Math.round(((event.clientX - rect.left) / rect.width) * 1000),
      y: Math.round(((event.clientY - rect.top) / rect.height) * 650),
    };
  };

  const cancelDrawing = () => {
    setStartPoint(null);
    setCurrentShape([]);
  };

  const handleCanvasClick = (event) => {
    if (tool === "Select") {
      if (event.target === event.currentTarget) {
        setSelectedObject(null);
      }
      return;
    }

    const point = getPosition(event);

    if (tool === "Point") {
      saveHistory({
        ...data,
        points: [...data.points, point],
      });
      return;
    }

    if (tool === "Line") {
      if (!startPoint) {
        setStartPoint(point);
      } else {
        saveHistory({
          ...data,
          lines: [...data.lines, { start: startPoint, end: point }],
        });
        setStartPoint(null);
      }
      return;
    }

    if (tool === "Rectangle") {
      if (!startPoint) {
        setStartPoint(point);
      } else {
        const x = Math.min(startPoint.x, point.x);
        const y = Math.min(startPoint.y, point.y);

        saveHistory({
          ...data,
          rectangles: [
            ...data.rectangles,
            {
              x,
              y,
              width: Math.abs(point.x - startPoint.x),
              height: Math.abs(point.y - startPoint.y),
            },
          ],
        });
        setStartPoint(null);
      }
      return;
    }

    if (tool === "Circle") {
      if (!startPoint) {
        setStartPoint(point);
      } else {
        saveHistory({
          ...data,
          circles: [
            ...data.circles,
            {
              center: startPoint,
              radius: distance(startPoint, point),
            },
          ],
        });
        setStartPoint(null);
      }
      return;
    }

    if (tool === "Polyline" || tool === "Polygon") {
      setCurrentShape((old) => [...old, point]);
    }
  };

  const finishShape = () => {
    if (tool === "Polyline" && currentShape.length < 2) {
      alert("Please add at least 2 vertices.");
      return;
    }

    if (tool === "Polygon" && currentShape.length < 3) {
      alert("A polygon needs at least 3 vertices.");
      return;
    }

    if (tool === "Polyline") {
      saveHistory({
        ...data,
        polylines: [...data.polylines, [...currentShape]],
      });
    } else if (tool === "Polygon") {
      saveHistory({
        ...data,
        polygons: [...data.polygons, [...currentShape]],
      });
    }

    setCurrentShape([]);
  };

  const selectObject = (event, type, index) => {
    if (tool !== "Select") return;

    event.stopPropagation();

    setSelectedObject({ type, index });

    const rect = event.currentTarget.ownerSVGElement.getBoundingClientRect();

    dragRef.current = {
      type,
      index,
      startX: event.clientX,
      startY: event.clientY,
      original: data,
      moved: false,
      scaleX: 1000 / rect.width,
      scaleY: 650 / rect.height,
    };
  };

  const moveObject = (objectData, type, index, dx, dy) => {
    const updated = {
      ...objectData,
      [type]: [...objectData[type]],
    };

    const movePoint = (point) => ({
      x: point.x + dx,
      y: point.y + dy,
    });

    const object = updated[type][index];

    if (type === "points") {
      updated.points[index] = movePoint(object);
    } else if (type === "lines") {
      updated.lines[index] = {
        start: movePoint(object.start),
        end: movePoint(object.end),
      };
    } else if (type === "rectangles") {
      updated.rectangles[index] = {
        ...object,
        x: object.x + dx,
        y: object.y + dy,
      };
    } else if (type === "circles") {
      updated.circles[index] = {
        ...object,
        center: movePoint(object.center),
      };
    } else if (type === "polylines" || type === "polygons") {
      updated[type][index] = object.map(movePoint);
    }

    return updated;
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;

    if (!drag || tool !== "Select") return;

    const dx = (event.clientX - drag.startX) * drag.scaleX;
    const dy = (event.clientY - drag.startY) * drag.scaleY;

    if (Math.abs(dx) + Math.abs(dy) < 2) return;

    drag.moved = true;

    setData(
      moveObject(
        drag.original,
        drag.type,
        drag.index,
        dx,
        dy
      )
    );
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.moved) {
      setHistory((old) => [...old, drag.original]);
      setFuture([]);
    }

    dragRef.current = null;
  };

  const getSelected = () => {
    if (!selectedObject) return null;

    return data[selectedObject.type]?.[selectedObject.index] ?? null;
  };

  useEffect(() => {
    const object = getSelected();

    if (!object || !selectedObject) {
      setEditValues({});
      return;
    }

    const { type } = selectedObject;

    if (type === "points") {
      setEditValues({ x: object.x, y: object.y });
    } else if (type === "rectangles") {
      setEditValues({
        x: object.x,
        y: object.y,
        width: object.width,
        height: object.height,
      });
    } else if (type === "circles") {
      setEditValues({
        x: object.center.x,
        y: object.center.y,
        radius: object.radius,
      });
    } else {
      setEditValues({});
    }
  }, [selectedObject]);

  const applyEdits = () => {
    if (!selectedObject) return;

    const { type, index } = selectedObject;

    const values = Object.values(editValues);

    if (
      values.some(
        (value) =>
          value === "" || !Number.isFinite(Number(value))
      )
    ) {
      alert("Please enter valid numbers in all fields.");
      return;
    }

    const newData = {
      ...data,
      [type]: [...data[type]],
    };

    const number = (key) => Number(editValues[key]);

    if (type === "points") {
      newData.points[index] = {
        x: number("x"),
        y: number("y"),
      };
    } else if (type === "rectangles") {
      newData.rectangles[index] = {
        x: number("x"),
        y: number("y"),
        width: Math.max(0, number("width")),
        height: Math.max(0, number("height")),
      };
    } else if (type === "circles") {
      newData.circles[index] = {
        center: {
          x: number("x"),
          y: number("y"),
        },
        radius: Math.max(0, number("radius")),
      };
    } else {
      return;
    }

    saveHistory(newData);
    alert("Object updated successfully!");
  };

  // FIXED DELETE FUNCTION
  const deleteSelected = () => {
    const target = selectedObject;

    if (!target) {
      alert("Please select an object first.");
      return;
    }

    const { type, index } = target;

    if (!data[type] || index < 0 || index >= data[type].length) {
      alert("Selected object could not be found.");
      setSelectedObject(null);
      return;
    }

    const previousData = data;

    const updatedData = {
      ...data,
      [type]: data[type].filter((_, i) => i !== index),
    };

    // Save previous state for Undo
    setHistory((old) => [...old, previousData]);

    // Clear Redo history
    setFuture([]);

    // Update geometry
    setData(updatedData);

    // Clear selection and dragging
    setSelectedObject(null);
    setEditValues({});
    dragRef.current = null;
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedObject &&
        !["INPUT", "TEXTAREA"].includes(
          document.activeElement?.tagName
        )
      ) {
        event.preventDefault();
        deleteSelected();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedObject, data]);

  const saveProject = () => {
    localStorage.setItem(
      "kaariGeometryProject",
      JSON.stringify(data)
    );
    alert("Project saved successfully!");
  };

  const exportJSON = () => {
    const file = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = "kaari-geometry-project.json";
    link.click();

    URL.revokeObjectURL(url);
  };

  const totalObjects = Object.values(data).reduce(
    (sum, items) => sum + items.length,
    0
  );

  const selectedName = selectedObject
    ? `${selectedObject.type.slice(0, -1)} #${selectedObject.index + 1}`
    : "No object selected";

  const selectedType = selectedObject?.type;
  const selected = getSelected();

  const field = (label, key) => (
    <label className="edit-field" key={key}>
      <span>{label}</span>
      <input
        type="number"
        value={editValues[key] ?? ""}
        onChange={(event) =>
          setEditValues((old) => ({
            ...old,
            [key]: event.target.value,
          }))
        }
      />
    </label>
  );

  return (
    <div className="app">
      <header className="top-header">
        <div className="brand">KAARI AI</div>

        <div className="app-name">
          2D Geometry Calculator
        </div>

        <div className="header-actions">
          <button onClick={undo} disabled={!history.length}>
            Undo
          </button>

          <button onClick={redo} disabled={!future.length}>
            Redo
          </button>

          <button onClick={saveProject}>Save</button>

          <button onClick={exportJSON}>Export JSON</button>
        </div>
      </header>

      <main className="main-layout">
        <aside className="panel tools-panel">
          <h2>Drawing Tools</h2>

          <div className="tool-list">
            {[
              "Select",
              "Point",
              "Line",
              "Polyline",
              "Rectangle",
              "Circle",
              "Polygon",
            ].map((item) => (
              <button
                key={item}
                className={
                  tool === item
                    ? "tool-button active"
                    : "tool-button"
                }
                onClick={() => {
                  setTool(item);
                  cancelDrawing();
                  setSelectedObject(null);
                  dragRef.current = null;
                }}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="selection-help">
            <h3>Move & Edit</h3>
            <p>1. Choose Select.</p>
            <p>2. Click a shape.</p>
            <p>3. Drag to move it.</p>
            <p>4. Edit dimensions in the inspector.</p>
          </div>
        </aside>

        <section className="panel workspace-panel">
          <h2>Geometry Workspace</h2>

          <div className="drawing-status">
            <div>
              Selected Tool: <strong>{tool}</strong>
            </div>

            {tool === "Select" && (
              <div className="selection-status">
                {selectedObject
                  ? `Selected: ${selectedName} — Drag to move`
                  : "Click an object to select and move it."}
              </div>
            )}

            {(tool === "Line" ||
              tool === "Rectangle" ||
              tool === "Circle") && (
              <div>
                {startPoint
                  ? "Click the second position to complete the shape."
                  : "Click on the canvas to start drawing."}
              </div>
            )}

            {(tool === "Polyline" || tool === "Polygon") && (
              <div>
                Click to add vertices. Vertices: {currentShape.length}
              </div>
            )}

            {tool === "Select" && selectedObject && (
              <button
                type="button"
                className="delete-button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  deleteSelected();
                }}
              >
                Delete Selected Object
              </button>
            )}

            {(tool === "Polyline" || tool === "Polygon") && (
              <div className="drawing-actions">
                <button
                  className="finish-button"
                  onClick={finishShape}
                  disabled={
                    currentShape.length <
                    (tool === "Polygon" ? 3 : 2)
                  }
                >
                  Finish {tool}
                </button>

                <button
                  className="cancel-button"
                  onClick={cancelDrawing}
                >
                  Cancel
                </button>
              </div>
            )}

            {startPoint && (
              <button
                className="cancel-button"
                onClick={cancelDrawing}
              >
                Cancel Drawing
              </button>
            )}
          </div>

          <div className="canvas-container">
            <svg
              className="geometry-canvas"
              viewBox="0 0 1000 650"
              preserveAspectRatio="none"
              onClick={handleCanvasClick}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <defs>
                <pattern
                  id="smallGrid"
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="#e8edf2"
                    strokeWidth="1"
                  />
                </pattern>

                <pattern
                  id="largeGrid"
                  width="100"
                  height="100"
                  patternUnits="userSpaceOnUse"
                >
                  <rect
                    width="100"
                    height="100"
                    fill="url(#smallGrid)"
                  />
                  <path
                    d="M 100 0 L 0 0 0 100"
                    fill="none"
                    stroke="#cbd5df"
                    strokeWidth="1.5"
                  />
                </pattern>
              </defs>

              <rect
                width="1000"
                height="650"
                fill="url(#largeGrid)"
              />

              <line
                x1="500"
                y1="0"
                x2="500"
                y2="650"
                stroke="#8493a3"
                strokeWidth="2"
              />

              <line
                x1="0"
                y1="325"
                x2="1000"
                y2="325"
                stroke="#8493a3"
                strokeWidth="2"
              />

              <text x="980" y="310" className="axis-label">X</text>
              <text x="515" y="22" className="axis-label">Y</text>
              <text x="515" y="345" className="axis-label">0</text>

              {data.lines.map((line, index) => (
                <line
                  key={`line-${index}`}
                  x1={line.start.x}
                  y1={line.start.y}
                  x2={line.end.x}
                  y2={line.end.y}
                  className={
                    selectedType === "lines" &&
                    selectedObject.index === index
                      ? "shape-line selected-shape"
                      : "shape-line"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "lines", index)
                  }
                />
              ))}

              {data.rectangles.map((rect, index) => (
                <rect
                  key={`rectangle-${index}`}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  className={
                    selectedType === "rectangles" &&
                    selectedObject.index === index
                      ? "shape-rectangle selected-shape"
                      : "shape-rectangle"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "rectangles", index)
                  }
                />
              ))}

              {data.circles.map((circle, index) => (
                <circle
                  key={`circle-${index}`}
                  cx={circle.center.x}
                  cy={circle.center.y}
                  r={circle.radius}
                  className={
                    selectedType === "circles" &&
                    selectedObject.index === index
                      ? "shape-circle selected-shape"
                      : "shape-circle"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "circles", index)
                  }
                />
              ))}

              {data.polylines.map((vertices, index) => (
                <polyline
                  key={`polyline-${index}`}
                  points={vertices
                    .map((p) => `${p.x},${p.y}`)
                    .join(" ")}
                  className={
                    selectedType === "polylines" &&
                    selectedObject.index === index
                      ? "shape-polyline selected-shape"
                      : "shape-polyline"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "polylines", index)
                  }
                />
              ))}

              {data.polygons.map((vertices, index) => (
                <polygon
                  key={`polygon-${index}`}
                  points={vertices
                    .map((p) => `${p.x},${p.y}`)
                    .join(" ")}
                  className={
                    selectedType === "polygons" &&
                    selectedObject.index === index
                      ? "shape-polygon selected-shape"
                      : "shape-polygon"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "polygons", index)
                  }
                />
              ))}

              {data.points.map((point, index) => (
                <circle
                  key={`point-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={
                    selectedType === "points" &&
                    selectedObject.index === index
                      ? 11
                      : 6
                  }
                  className={
                    selectedType === "points" &&
                    selectedObject.index === index
                      ? "shape-point selected-point"
                      : "shape-point"
                  }
                  onPointerDown={(event) =>
                    selectObject(event, "points", index)
                  }
                />
              ))}

              {currentShape.length > 0 && (
                <>
                  <polyline
                    points={currentShape
                      .map((p) => `${p.x},${p.y}`)
                      .join(" ")}
                    className="preview-line"
                  />

                  {currentShape.map((point, index) => (
                    <circle
                      key={`preview-${index}`}
                      cx={point.x}
                      cy={point.y}
                      r="7"
                      className="shape-point"
                    />
                  ))}
                </>
              )}

              {startPoint && (
                <circle
                  cx={startPoint.x}
                  cy={startPoint.y}
                  r="7"
                  className="shape-point"
                />
              )}
            </svg>
          </div>

          <div className="canvas-footer">
            <span>Total Objects: {totalObjects}</span>
            <span>Canvas: 1000 × 650 units</span>
          </div>
        </section>

        <aside className="panel inspector-panel">
          <h2>Properties Inspector</h2>

          <section className="inspector-section">
            <h3>Object Information</h3>
            <p>Total Points: {data.points.length}</p>
            <p>Total Lines: {data.lines.length}</p>
            <p>Total Polylines: {data.polylines.length}</p>
            <p>Total Rectangles: {data.rectangles.length}</p>
            <p>Total Circles: {data.circles.length}</p>
            <p>Total Polygons: {data.polygons.length}</p>
          </section>

          <section className="inspector-section">
            <h3>Selected Object</h3>
            <p className="selection-status">{selectedName}</p>

            {selected && (
              <>
                {selectedType === "points" && (
                  <>
                    {field("X Position", "x")}
                    {field("Y Position", "y")}
                  </>
                )}

                {selectedType === "rectangles" && (
                  <>
                    {field("X Position", "x")}
                    {field("Y Position", "y")}
                    {field("Width", "width")}
                    {field("Height", "height")}
                  </>
                )}

                {selectedType === "circles" && (
                  <>
                    {field("Centre X", "x")}
                    {field("Centre Y", "y")}
                    {field("Radius", "radius")}
                  </>
                )}

                {["points", "rectangles", "circles"].includes(
                  selectedType
                ) ? (
                  <button
                    className="apply-button"
                    onClick={applyEdits}
                  >
                    Apply Changes
                  </button>
                ) : (
                  <p className="empty-text">
                    This object can be moved or deleted.
                    Dimension editing is not available for this
                    type yet.
                  </p>
                )}
              </>
            )}
          </section>

          <section className="inspector-section">
            <h3>Point Information</h3>
            {data.points.length === 0 ? (
              <p className="empty-text">No points created</p>
            ) : (
              data.points.map((point, index) => (
                <p key={index}>
                  Point {index + 1}: X {point.x}, Y {point.y}
                </p>
              ))
            )}
          </section>

          <section className="inspector-section">
            <h3>Line Information</h3>
            {data.lines.length === 0 ? (
              <p className="empty-text">No lines created</p>
            ) : (
              data.lines.map((line, index) => (
                <p key={index}>
                  Line {index + 1}: Length{" "}
                  {format(distance(line.start, line.end))}
                </p>
              ))
            )}
          </section>

          <section className="inspector-section">
            <h3>Polyline Information</h3>
            {data.polylines.length === 0 ? (
              <p className="empty-text">No polylines created</p>
            ) : (
              data.polylines.map((vertices, index) => {
                const length = vertices
                  .slice(1)
                  .reduce(
                    (sum, point, i) =>
                      sum + distance(vertices[i], point),
                    0
                  );

                return (
                  <p key={index}>
                    Polyline {index + 1}: {vertices.length} vertices,
                    Length {format(length)}
                  </p>
                );
              })
            )}
          </section>

          <section className="inspector-section">
            <h3>Rectangle Information</h3>
            {data.rectangles.length === 0 ? (
              <p className="empty-text">No rectangles created</p>
            ) : (
              data.rectangles.map((rect, index) => (
                <p key={index}>
                  Rectangle {index + 1}: Width {format(rect.width)},
                  Height {format(rect.height)}, Area{" "}
                  {format(rect.width * rect.height)}, Perimeter{" "}
                  {format(2 * (rect.width + rect.height))}
                </p>
              ))
            )}
          </section>

          <section className="inspector-section">
            <h3>Circle Information</h3>
            {data.circles.length === 0 ? (
              <p className="empty-text">No circles created</p>
            ) : (
              data.circles.map((circle, index) => (
                <p key={index}>
                  Circle {index + 1}: Radius {format(circle.radius)},
                  Area {format(Math.PI * circle.radius ** 2)},
                  Circumference{" "}
                  {format(2 * Math.PI * circle.radius)}
                </p>
              ))
            )}
          </section>

          <section className="inspector-section">
            <h3>Polygon Information</h3>
            {data.polygons.length === 0 ? (
              <p className="empty-text">No polygons created</p>
            ) : (
              data.polygons.map((vertices, index) => (
                <p key={index}>
                  Polygon {index + 1}: {vertices.length} vertices,
                  Area {format(polygonArea(vertices))},
                  Perimeter {format(polygonPerimeter(vertices))}
                </p>
              ))
            )}
          </section>
        </aside>
      </main>
    </div>
  );
}

export default App;
