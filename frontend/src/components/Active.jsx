import React from 'react';
import Task from './Task/Task';
import { useContext } from 'react';
import TaskContext from '../context/TaskContext';
function Active() {
    const { tasks } = useContext(TaskContext);
    const visible = tasks.filter((task) => !task.completed);
    return (
        <div>
            {
                visible.length !== 0 ? (
                    visible.map((task) => <Task key={task._id} task={task} />)
                ) : (
                    <h1>No Task Found</h1>
                )
            }
        </div>
    );
}

export default Active;