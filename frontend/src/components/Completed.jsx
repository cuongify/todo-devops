import React, { useContext } from "react";
import TaskContext from "../context/TaskContext";
import CompletedTask from "./CompletedTask";
function Completed() {
    const { tasks } = useContext(TaskContext);
    const visible = tasks.filter((task) => task.completed);
    return (
        <div>
            {
                visible.length !== 0 ? (
                    visible.map((task) => <CompletedTask key={task._id} task={task} />)
                ) : (
                    <h1>No Task Found</h1>
                )
            }
        </div>
    );
}

export default Completed;